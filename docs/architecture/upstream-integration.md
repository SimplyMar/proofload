# Upstream integration: LoadSketch

Audited on 26 December 2026 at commit `b342deba1398772e2bedd3c0f8862fbe9095f808`.

## Can we reuse the engine?

Yes. Starting from `src/engine/index.ts`, the import closure is 15 files. The only npm dependency is `zod`. Nothing in it imports React, app state or browser APIs.

The translation module is the one exception: it uses `import.meta.glob` and `node:fs`. We replace it, and the two locale files only it imports, with a small shim.

## Upstream checks

Run on Node 25.9 and macOS.

| Check                                                             | Result            |
| ----------------------------------------------------------------- | ----------------- |
| Type check                                                        | Passed            |
| Quick test suite                                                  | 1,118 of 1,119    |
| Queueing, accuracy, golden, brief, component and constraint tests | 212 of 212 passed |

The failing test, in `tests/presets.test.ts`, covers saving component presets in the upstream UI. We do not use that code. Upstream's test runner does not officially support Node 25, which may be the cause; we did not confirm it.

We did not run upstream's course, on-call or end-to-end browser tests, because they cover features we do not import.

## What we checked for our own use

- **Determinism:** the same design, scenario and seed gave identical output in repeated runs.
- **Speed:** a 20 to 30 second scenario at 10,000 to 20,000 requests per second takes about 0.7 to 1.7 seconds.

## Formats

- **Design:** `loadsketch/design@1`. Nodes have `id`, `kind`, `pos` and `params`. Edges have `from`, `to` and optional settings such as `timeoutMs` and `retries`.
- **Scenario:** `loadsketch/scenario@1`. Traffic rate, read share, seed, duration, warm-up and timed events such as `down`, `slow` and `spike`.

## What the engine does not model

- Network bandwidth, CPU and memory.
- The content of data, so it cannot prove that data is correct.
- Specific products. A database here is a generic one, not PostgreSQL.
- Link deletion or cache invalidation. Our first challenge covers these through written questions instead.
