/// <reference lib="webworker" />
import type { ScenarioFile } from '@proofload/challenge-schema';
import type { Architecture, SimulationEvidence } from '@proofload/domain';
import { DesignError, runScenario } from '@proofload/simulator-adapter';

export interface SimulateRequest {
  design: Architecture;
  scenario: ScenarioFile;
}
export type SimulateReply =
  | { type: 'progress'; share: number }
  | { type: 'done'; run: SimulationEvidence }
  | { type: 'failed'; message: string };

const reply = (message: SimulateReply) => self.postMessage(message);

self.onmessage = async ({ data }: MessageEvent<SimulateRequest>) => {
  try {
    let last = 0;
    const run = await runScenario(data.design, data.scenario, {
      onProgress: (share) => {
        if (share - last < 0.05) return;
        last = share;
        reply({ type: 'progress', share });
      },
    });
    reply({ type: 'done', run });
  } catch (error) {
    const message =
      error instanceof DesignError ? error.message : 'The simulator stopped unexpectedly.';
    reply({ type: 'failed', message });
  }
};
