import { loadChallenge } from '@proofload/challenge-loader';
import type { ChallengePackage } from '@proofload/challenge-schema';

const modules = import.meta.glob<unknown>('../../../../content/challenges/**/*.json', {
  eager: true,
  import: 'default',
});

const byChallenge = new Map<string, Record<string, unknown>>();
for (const [path, data] of Object.entries(modules)) {
  const [, id, file] = /\/content\/challenges\/([^/]+)\/(.+)$/.exec(path) ?? [];
  if (id) byChallenge.set(id, { ...byChallenge.get(id), [file]: data });
}

/** CI validates every challenge. A broken one is left out here rather than crashing the site. */
export const challenges: ChallengePackage[] = [...byChallenge].flatMap(([id, files]) => {
  const result = loadChallenge(files);
  if (result.ok) return [result.pack];
  console.error(`Challenge "${id}" is invalid`, result.issues);
  return [];
});
