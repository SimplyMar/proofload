import { describe, expect, it } from 'vitest';
import {
  architectureSchema,
  connectionId,
  formatMetric,
  hashDesign,
  stableStringify,
  type Architecture,
} from './index.ts';

const design: Architecture = {
  schema: 'loadsketch/design@1',
  name: 'Test',
  nodes: [
    { id: 'users', kind: 'client', pos: [0, 0] },
    { id: 'api', kind: 'service', pos: [200, 0], params: { instances: 2 } },
  ],
  edges: [{ from: 'users', to: 'api' }],
};

describe('design', () => {
  it('rejects unknown fields and unsafe ids', () => {
    expect(architectureSchema.safeParse(design).success).toBe(true);
    expect(architectureSchema.safeParse({ ...design, script: 'x' }).success).toBe(false);
    const bad = { ...design, nodes: [{ id: '<img>', kind: 'client', pos: [0, 0] }] };
    expect(architectureSchema.safeParse(bad).success).toBe(false);
  });

  it('gives connections stable ids', () => {
    expect(connectionId({ from: 'a', to: 'b' })).toBe('a->b');
    expect(connectionId({ from: 'a', to: 'b', on: 'read' })).toBe('a->b:read');
  });
});

describe('hash', () => {
  it('ignores key order', () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
  });

  it('changes with behaviour, not with layout or names', async () => {
    const base = await hashDesign(design);
    const moved = structuredClone(design);
    moved.nodes[1].pos = [500, 90];
    moved.nodes[1].label = 'Redirects';
    expect(await hashDesign(moved)).toBe(base);
    const resized = structuredClone(design);
    resized.nodes[1].params = { instances: 3 };
    expect(await hashDesign(resized)).not.toBe(base);
  });
});

describe('formatMetric', () => {
  it('never rounds an imperfect success rate up to 100%', () => {
    expect(formatMetric({ key: 'success_rate', value: 99.996 })).toBe('99.99%');
    expect(formatMetric({ key: 'success_rate', value: 100 })).toBe('100%');
    expect(formatMetric({ key: 'success_rate', value: 64.37 })).toBe('64.4%');
    expect(formatMetric({ key: 'p95_latency_ms', value: 550.738 })).toBe('551 ms');
  });
});
