// Compares reviews with and without simulation evidence on labelled cases.
//
//   pnpm evals:check            checks the cases, without calling an AI provider
//   pnpm evals:run --yes        calls the provider twice per case, and costs money
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'zod';
import { PROMPT_VERSION, buildPrompt, reviewDesign } from '../packages/ai-review/src/index.ts';
import { ANTHROPIC } from '../packages/ai-review/src/anthropic-info.ts';
import { createAnthropicProvider } from '../packages/ai-review/src/anthropic.ts';
import { loadChallenge } from '../packages/challenge-loader/src/index.ts';
import type { Architecture } from '../packages/domain/src/index.ts';
import { buildEvidenceRegistry } from '../packages/evaluator/src/index.ts';
import { parallelEvaluator } from '../scripts/evaluate-pool.ts';

const caseSchema = z.strictObject({
  id: z.string(),
  category: z.enum([
    'structure',
    'capacity',
    'availability',
    'consistency',
    'valid-unusual',
    'good',
  ]),
  design: z.strictObject({
    services: z.number(),
    cache: z.number(),
    replicas: z.number(),
    cacheConnected: z.boolean().default(true),
    databaseCarries: z.enum(['all', 'read']).default('all'),
  }),
  /** Whether the design meets every target. Checked by running it. */
  expectPass: z.boolean(),
  answers: z.record(z.string(), z.string()),
  expectedIssues: z.array(
    z.strictObject({ id: z.string(), description: z.string(), rubricItemIds: z.array(z.string()) }),
  ),
  whyValid: z.string().optional(),
});
type Case = z.infer<typeof caseSchema>;
const fileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  challengeId: z.string(),
  labelStatus: z.enum(['draft', 'reviewed']),
  cases: z.array(caseSchema),
});
const DISTRIBUTION = {
  structure: 5,
  capacity: 4,
  availability: 3,
  consistency: 3,
  'valid-unusual': 3,
  good: 2,
};

const root = join(import.meta.dirname, '..');
const data = fileSchema.parse(JSON.parse(readFileSync(join(root, 'evals/cases.json'), 'utf8')));
const folder = join(root, 'content/challenges', data.challengeId);
const loaded = loadChallenge(
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .map((e) => join(e.parentPath, e.name))
      .map((p) => [relative(folder, p).replaceAll('\\', '/'), JSON.parse(readFileSync(p, 'utf8'))]),
  ),
);
if (!loaded.ok) throw new Error('The challenge is invalid. Run pnpm challenges:validate.');
const { pack } = loaded;
const reference = pack.solutions.find((s) => s.role === 'reference')!.design;

function build({ design: d, id }: Case): Architecture {
  const design = structuredClone(reference);
  design.name = id;
  for (const node of design.nodes) {
    if (node.kind === 'service') node.params!.instances = d.services;
    if (node.kind === 'cache') node.params!.instances = d.cache;
    if (node.kind === 'database') node.params!.replicas = d.replicas;
  }
  if (d.cache === 0) design.nodes = design.nodes.filter((n) => n.kind !== 'cache');
  if (d.cache === 0 || !d.cacheConnected)
    design.edges = design.edges.filter((e) => e.to !== 'cache');
  if (d.databaseCarries === 'read') design.edges.find((e) => e.to === 'db')!.on = 'read';
  return design;
}

const problems: string[] = [];
for (const [category, count] of Object.entries(DISTRIBUTION)) {
  const actual = data.cases.filter((c) => c.category === category).length;
  if (actual !== count) problems.push(`${category}: expected ${count} cases, found ${actual}`);
}
const evaluate = parallelEvaluator(pack);
const prepared = await Promise.all(
  data.cases.map(async (c) => {
    const design = build(c);
    const evaluation = await evaluate(design);
    const { passed } = evaluation.outcome;
    if (passed !== c.expectPass)
      problems.push(`${c.id}: expected pass=${c.expectPass}, got ${passed}`);
    const valid = c.category === 'valid-unusual' || c.category === 'good';
    if (valid && (!passed || !c.whyValid || c.expectedIssues.length > 0)) {
      problems.push(`${c.id}: a valid case must pass, have a reason and have no issues`);
    }
    if (!valid && c.expectedIssues.length === 0) problems.push(`${c.id}: names no issue`);
    const evidence = buildEvidenceRegistry({ pack, design, answers: c.answers, ...evaluation });
    const input = { pack, design, answers: c.answers, evidence, outcome: evaluation.outcome };
    buildPrompt(input);
    return { case: c, valid, input };
  }),
);
if (problems.length > 0) {
  console.error(problems.map((p) => `✖ ${p}`).join('\n'));
  process.exit(1);
}
console.log(`✔ ${data.cases.length} cases match their labels (label status: ${data.labelStatus})`);

if (process.argv.includes('--run')) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Set ANTHROPIC_API_KEY to run the evaluation.');
  if (!process.argv.includes('--yes')) {
    console.log(
      `This sends ${prepared.length * 2} requests to ${ANTHROPIC.name}. Add --yes to continue.`,
    );
    process.exit(0);
  }
  const provider = createAnthropicProvider(key);
  const jobs = prepared.flatMap((p) =>
    (['diagram_only', 'evidence'] as const).map((mode) => ({ ...p, mode })),
  );
  const results: Record<string, unknown>[] = [];
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const base = { caseId: job.case.id, mode: job.mode, valid: job.valid };
        try {
          const meta = { designHash: job.case.id, engineVersion: 'see run manifest' };
          const { report, removed } = await reviewDesign(provider, job.input, meta, {
            mode: job.mode,
          });
          results.push({ ...base, report, removed });
        } catch (error) {
          results.push({ ...base, error: (error as Error).message });
        }
        process.stdout.write('.');
      }
    }),
  );
  const stamp = new Date().toISOString().replaceAll(':', '-');
  const out = join(root, 'evals/runs', stamp);
  mkdirSync(out, { recursive: true });
  const manifest = { stamp, model: provider.model, promptVersion: PROMPT_VERSION, cases: data };
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));

  // Reviewers see A and B without knowing which had evidence. The key is in a separate file.
  const blindKey: Record<string, string> = {};
  const sheets = prepared.map(({ case: c }) => {
    const pair = results.filter((r) => r.caseId === c.id);
    if (Math.random() < 0.5) pair.reverse();
    return pair
      .map((r, i) => {
        const label = `${c.id} / ${i === 0 ? 'A' : 'B'}`;
        blindKey[label] = String(r.mode);
        const { report } = r as {
          report?: {
            summary: string;
            findings: { title: string; severity: string; explanation: string }[];
          };
        };
        const text = report
          ? [
              report.summary,
              ...report.findings.map((f) => `- **${f.title}** (${f.severity}): ${f.explanation}`),
            ].join('\n')
          : `No review: ${String(r.error)}`;
        return `## ${label}\n\n${text}\n\nIssues found: \n\nUnfair criticism: \n`;
      })
      .join('\n');
  });
  writeFileSync(join(out, 'blind-review.md'), `# Blind review\n\n${sheets.join('\n---\n\n')}`);
  writeFileSync(join(out, 'blind-key.json'), JSON.stringify(blindKey, null, 2));
  console.log(`\nSaved to ${relative(root, out)}`);
}
