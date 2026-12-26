// Creates a challenge folder that already validates, so authors change one thing at a time.
// Usage: pnpm challenges:new <id> "<title>"
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [id, title] = process.argv.slice(2);
const root = join(import.meta.dirname, '..', 'content', 'challenges');
if (!id || !/^[a-z][a-z0-9-]{2,40}$/.test(id) || !title) {
  console.error(
    'Usage: pnpm challenges:new <id> "<title>"\nExample: pnpm challenges:new news-feed "Design a news feed"',
  );
  process.exit(1);
}
const target = join(root, id);
if (existsSync(target)) {
  console.error(`content/challenges/${id} already exists.`);
  process.exit(1);
}
cpSync(join(root, 'url-shortener'), target, { recursive: true });
const file = join(target, 'challenge.json');
const challenge = { ...JSON.parse(readFileSync(file, 'utf8')), id, title, version: '0.1.0' };
writeFileSync(file, `${JSON.stringify(challenge, null, 2)}\n`);
console.log(`Created content/challenges/${id} from the URL shortener.

Next:
1. Read docs/authoring/README.md.
2. Change the brief, scenarios, rubric, solutions and flawed designs.
3. Run: pnpm challenges:validate ${id} --verbose`);
