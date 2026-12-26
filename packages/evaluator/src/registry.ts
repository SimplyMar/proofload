import type { ChallengePackage } from '@proofload/challenge-schema';
import {
  METRICS,
  componentName,
  formatMetric,
  type Architecture,
  type EvidenceItem,
  type SimulationEvidence,
} from '@proofload/domain';
import type { Outcome } from './outcome.ts';
import type { RuleResult } from './rules.ts';

export const evidenceId = {
  metric: (scenarioId: string, key: string) => `sim:${scenarioId}:${key}`,
  component: (scenarioId: string, componentId: string, key: string) =>
    `sim:${scenarioId}:${componentId}:${key}`,
  diagnostic: (scenarioId: string, index: number) => `diag:${scenarioId}:${index}`,
  rule: (ruleId: string) => `rule:${ruleId}`,
  requirement: (requirementId: string, scenarioId: string) => `req:${requirementId}:${scenarioId}`,
  rubric: (itemId: string) => `rubric:${itemId}`,
  answer: (questionId: string) => `answer:${questionId}`,
};

/** Gives every fact a stable id. A review may cite these and nothing else. */
export function buildEvidenceRegistry(input: {
  pack: ChallengePackage;
  design: Architecture;
  rules: RuleResult[];
  runs: SimulationEvidence[];
  outcome: Outcome;
  answers: Record<string, string>;
}): EvidenceItem[] {
  const { pack, design, rules, runs, outcome, answers } = input;
  const items: EvidenceItem[] = [];
  const scenarioTitle = (id: string) => pack.scenarios.find((s) => s.id === id)?.title ?? id;
  const nameOf = (id: string) => {
    const node = design.nodes.find((n) => n.id === id);
    return node ? componentName(node) : id;
  };

  for (const r of outcome.requirements) {
    const metric = { key: r.target.metric, value: r.target.value };
    const wanted = `${r.target.operator === 'lte' ? 'at most' : 'at least'} ${formatMetric(metric)}`;
    const measured =
      r.actual === undefined
        ? 'nothing was measured'
        : `measured ${formatMetric({ key: r.target.metric, value: r.actual })}`;
    if (r.status === 'not_run' || r.status === 'not_applicable') continue;
    items.push({
      id: evidenceId.requirement(r.requirementId, r.scenarioId),
      kind: 'requirement_check',
      label: `${r.label} (${scenarioTitle(r.scenarioId)})`,
      text: `${r.label}, ${scenarioTitle(r.scenarioId)}: needs ${wanted}, ${measured}.`,
      scenarioId: r.scenarioId,
      status: r.status,
      ...(r.actual === undefined ? {} : { value: r.actual, unit: METRICS[r.target.metric].unit }),
    });
  }

  for (const rule of rules) {
    items.push({
      id: evidenceId.rule(rule.ruleId),
      kind: 'structural_check',
      label: rule.title,
      text: `${rule.title}: ${rule.message}`,
      status: rule.status === 'warn' ? 'info' : rule.status,
      ...(rule.componentIds.length === 1 ? { componentId: rule.componentIds[0] } : {}),
    });
  }

  for (const run of runs) {
    const title = scenarioTitle(run.scenarioId);
    const push = (id: string, metric: (typeof run.systemMetrics)[number], componentId?: string) => {
      const { label, unit } = METRICS[metric.key];
      const subject = componentId ? `${nameOf(componentId)}, ${label.toLowerCase()}` : label;
      items.push({
        id,
        kind: 'simulation_metric',
        label: `${subject} (${title})`,
        text: `${subject}, ${title}: ${formatMetric(metric)}.`,
        value: metric.value,
        unit,
        scenarioId: run.scenarioId,
        status: 'info',
        ...(componentId ? { componentId } : {}),
      });
    };
    for (const m of run.systemMetrics) push(evidenceId.metric(run.scenarioId, m.key), m);
    for (const c of run.componentMetrics) {
      for (const m of c.metrics) {
        push(evidenceId.component(run.scenarioId, c.componentId, m.key), m, c.componentId);
      }
    }
    run.diagnostics.forEach((d, i) => {
      items.push({
        id: evidenceId.diagnostic(run.scenarioId, i),
        kind: 'simulation_diagnostic',
        label: `Simulator note (${title})`,
        text: d.message,
        scenarioId: run.scenarioId,
        status: 'info',
        ...(d.componentId ? { componentId: d.componentId } : {}),
      });
    });
  }

  for (const item of pack.rubric.items) {
    items.push({
      id: evidenceId.rubric(item.id),
      kind: 'rubric_item',
      label: item.title,
      text: item.strongAnswer,
      status: 'info',
    });
  }
  for (const q of pack.challenge.questions) {
    const answer = answers[q.id]?.trim();
    if (!answer) continue;
    items.push({
      id: evidenceId.answer(q.id),
      kind: 'learner_answer',
      label: `Your answer: ${q.prompt}`,
      text: answer,
      status: 'info',
    });
  }
  return items;
}
