import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadChallenge } from './index.ts';

const folder = join(import.meta.dirname, '../../../content/challenges/url-shortener');
const readFiles = (): Record<string, any> =>
  Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith('.json'))
      .map((e) => join(e.parentPath, e.name))
      .map((path) => [relative(folder, path), JSON.parse(readFileSync(path, 'utf8'))]),
  );
const issuesAfter = (change: (files: Record<string, any>) => void): string[] => {
  const files = readFiles();
  change(files);
  const result = loadChallenge(files);
  return result.ok ? [] : result.issues.map((i) => `${i.file}#${i.pointer}: ${i.message}`);
};

describe('loadChallenge', () => {
  it('loads the URL shortener', () => {
    const result = loadChallenge(readFiles());
    expect(result.ok && result.pack.solutions.map((s) => s.role)).toEqual([
      'reference',
      'alternative',
    ]);
  });

  it.each([
    ['a missing file', (f: any) => delete f['rubric.json'], 'rubric.json#/: file is missing'],
    [
      'an unlisted file',
      (f: any) => (f['scenarios/typo.json'] = {}),
      'scenarios/typo.json#/: file is not listed in challenge.json',
    ],
    [
      'an unknown scenario',
      (f: any) => (f['challenge.json'].requirements.nonFunctional[0].scenarios = ['nope']),
      'challenge.json#/requirements/nonFunctional/0/scenarios/0: unknown scenario "nope"',
    ],
    [
      'a setting the engine does not have',
      (f: any) => (f['challenge.json'].components[2].given.colour = 1),
      'challenge.json#/components/2/given/colour: "service" has no setting "colour"',
    ],
    [
      'an unknown rubric item',
      (f: any) => (f['challenge.json'].questions[0].rubricItemIds = ['nope']),
      'challenge.json#/questions/0/rubricItemIds/0: unknown rubric item "nope"',
    ],
    [
      'an unknown rule',
      (f: any) => (f['flawed/over-budget.json'].expected.failedRules = ['nope']),
      'flawed/over-budget.json#/expected/failedRules/0: unknown rule "nope"',
    ],
  ])('reports %s with its location', (_name, change, message) => {
    expect(issuesAfter(change)).toContain(message);
  });

  it('rejects an unsupported fault type and points to it', () => {
    const issues = issuesAfter((f) => (f['scenarios/cache-down.json'].faults[0].type = 'melt'));
    expect(issues.join()).toContain('scenarios/cache-down.json#/faults/0/type');
  });

  it('needs an alternative solution', () => {
    const issues = issuesAfter((f) => (f['solutions/replicas-only.json'].role = 'reference'));
    expect(issues).toContain('challenge.json#/solutions: needs at least one alternative solution');
  });
});
