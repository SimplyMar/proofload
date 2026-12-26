import type { Challenge } from '@proofload/challenge-schema';

/** Only the challenge.json files, so the home page stays small. CI validates them. */
const files = import.meta.glob<Challenge>('../../../../content/challenges/*/challenge.json', {
  eager: true,
  import: 'default',
});
export const catalogue: Challenge[] = Object.values(files);
