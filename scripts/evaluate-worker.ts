import { parentPort, workerData } from 'node:worker_threads';
import type { ChallengePackage } from '../packages/challenge-schema/src/index.ts';
import type { Architecture } from '../packages/domain/src/index.ts';
import { evaluateDesign } from '../packages/challenge-loader/src/index.ts';

const { pack, design } = workerData as { pack: ChallengePackage; design: Architecture };
// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a Node worker has no origin
parentPort?.postMessage(await evaluateDesign(pack, design));
