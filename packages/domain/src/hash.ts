import type { Architecture } from './design.ts';

/** JSON with sorted keys, so equal values always give equal text. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .toSorted(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Identifies what a design does. Moving or renaming a component does not change it. */
export async function hashDesign(design: Architecture): Promise<string> {
  const behaviour = {
    nodes: design.nodes.map(({ id, kind, params }) => ({ id, kind, params: params ?? {} })),
    edges: design.edges,
  };
  const bytes = new TextEncoder().encode(stableStringify(behaviour));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
