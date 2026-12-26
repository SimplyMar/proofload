import { parentPort, workerData } from 'node:worker_threads';
import type { ChallengePackage } from '../packages/challenge-schema/src/index.ts';
import type { Architecture } from '../packages/domain/src/index.ts';
import { evaluateDesign } from '../packages/challenge-loader/src/index.ts';

const { pack, design } = workerData as { pack: ChallengePackage; design: Architecture };
parentPort?.postMessage(await evaluateDesign(pack, design));
