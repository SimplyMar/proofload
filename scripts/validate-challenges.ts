// Validates challenge folders: schemas, references, engine compatibility and measured outcomes.
// Usage: pnpm challenges:validate [challenge-id] [--verbose]
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { formatMetric } from '../packages/domain/src/index.ts';
import { loadChallenge, verifyOutcomes } from '../packages/challenge-loader/src/index.ts';
import { parallelEvaluator } from './evaluate-pool.ts';

const root = join(import.meta.dirname, '..', 'content', 'challenges');
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const only = args.find((a) => !a.startsWith('--'));
const ids = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && (!only || d.name === only))
  .map((d) => d.name);

if (ids.length === 0) {
  console.error(only ? `No challenge named "${only}".` : 'No challenges found.');
  process.exit(1);
}

let failed = false;
for (const id of ids) {
  const folder = join(root, id);
  const files: Record<string, unknown> = {};
  const problems: string[] = [];
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(folder, path).replaceAll('\\', '/');
    try {
      files[name] = JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
      problems.push(`${name}#/: not valid JSON (${(error as Error).message})`);
    }
  }
  if (!existsSync(join(folder, 'challenge.json')))
    problems.push('challenge.json#/: file is missing');

  const loaded = problems.length === 0 ? loadChallenge(files) : undefined;
  if (loaded && !loaded.ok) {
    problems.push(...loaded.issues.map((i) => `${i.file}#${i.pointer}: ${i.message}`));
  }
  if (loaded?.ok) {
    if (loaded.pack.challenge.id !== id) problems.push(`challenge.json#/id: must be "${id}"`);
    const { issues, evaluations } = await verifyOutcomes(
      loaded.pack,
      parallelEvaluator(loaded.pack),
    );
    problems.push(...issues.map((i) => `${i.file}#${i.pointer}: ${i.message}`));
    if (verbose) {
      for (const { id: name, type, evaluation } of evaluations) {
        console.log(`\n${type} ${name}: ${evaluation.outcome.passed ? 'passes' : 'fails'}`);
        for (const r of evaluation.outcome.requirements) {
          const actual =
            r.actual === undefined ? '' : formatMetric({ key: r.target.metric, value: r.actual });
          console.log(`  ${r.status.padEnd(14)} ${r.requirementId} / ${r.scenarioId} ${actual}`);
        }
        for (const r of evaluation.rules.filter((x) => x.status !== 'pass')) {
          console.log(`  ${r.status.padEnd(14)} ${r.ruleId}: ${r.message}`);
        }
      }
      console.log('');
    }
  }
  if (problems.length > 0) {
    failed = true;
    console.error(`✖ ${id}`);
    for (const p of problems) console.error(`  ${p}`);
  } else {
    console.log(`✔ ${id}`);
  }
}
process.exit(failed ? 1 : 0);
