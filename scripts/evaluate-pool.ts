import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { ChallengePackage } from '../packages/challenge-schema/src/index.ts';
import type { Architecture } from '../packages/domain/src/index.ts';
import type { Evaluation } from '../packages/challenge-loader/src/index.ts';

const TIMEOUT_MS = 90_000;
/** At most half the cores, so the computer stays usable. */
const LIMIT = Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2)));

const evaluateInWorker = (pack: ChallengePackage, design: Architecture): Promise<Evaluation> =>
  new Promise((resolve, reject) => {
    const url = new URL('./evaluate-worker.ts', import.meta.url);
    const worker = new Worker(url, { workerData: { pack, design } });
    const timer = setTimeout(() => {
      reject(new Error(`"${design.name}" did not finish in ${TIMEOUT_MS / 1000} s`));
      void worker.terminate();
    }, TIMEOUT_MS);
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => {
      clearTimeout(timer);
      // Has no effect when a message has already arrived.
      reject(new Error(`the worker for "${design.name}" stopped with code ${code}`));
    });
  });

/** Returns a function that evaluates designs in parallel, a few at a time. */
export function parallelEvaluator(
  pack: ChallengePackage,
): (design: Architecture) => Promise<Evaluation> {
  let running = 0;
  const waiting: (() => void)[] = [];
  return async (design) => {
    if (running >= LIMIT) await new Promise<void>((resolve) => waiting.push(resolve));
    else running += 1;
    try {
      return await evaluateInWorker(pack, design);
    } finally {
      // Pass the free place straight to the next design in line.
      const next = waiting.shift();
      if (next) next();
      else running -= 1;
    }
  };
}
