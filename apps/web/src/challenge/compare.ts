import type { ChallengePackage } from '@proofload/challenge-schema';
import type { Architecture } from '@proofload/domain';
import { evaluateOutcome, runRules, type Outcome } from '@proofload/evaluator';
import { scenarioApplies } from '@proofload/simulator-adapter';
import { simulateAll } from '../workers/simulate.ts';

/** Runs a solution through the same scenarios and seeds as the learner's design. */
export async function evaluateDesign(
  pack: ChallengePackage,
  design: Architecture,
  signal: AbortSignal,
): Promise<Outcome> {
  const scenarios = pack.scenarios.filter((s) => scenarioApplies(design, s));
  const runs = await simulateAll(design, scenarios, () => {}, signal);
  const rules = runRules(pack.challenge, design, pack.scenarios[0]);
  return evaluateOutcome(pack.challenge, pack.scenarios, design, rules, runs);
}
