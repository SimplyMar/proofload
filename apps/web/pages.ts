import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Pages that get their own HTML file, so links work and search engines see a title. */
export interface Page {
  path: string;
  title: string;
  description: string;
}

const content = join(import.meta.dirname, '../../content/challenges');

export const pages: Page[] = [
  {
    path: '',
    title: 'Proofload: learn system design by testing it',
    description:
      'Build an architecture, run traffic through it, see what breaks and defend your choices. Free and open source.',
  },
  ...readdirSync(content).map((id) => {
    const c = JSON.parse(readFileSync(join(content, id, 'challenge.json'), 'utf8'));
    return {
      path: `challenges/${id}/`,
      title: `${c.title} | Proofload`,
      description: c.summary as string,
    };
  }),
];
