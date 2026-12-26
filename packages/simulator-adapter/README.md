# Simulator adapter

The only package that may import the simulation engine. It turns a Proofload design and scenario into engine input, and engine output into normalized evidence.

## The vendored engine

`vendor/loadsketch` holds the engine and schema files from [LoadSketch](https://github.com/minchenlee/loadsketch) by Minchen Lee, under the MIT licence. `UPSTREAM.json` records the exact commit and a SHA-256 for every file, and a test fails if a vendored file changes.

One file, `i18n/index.ts`, is our own shim. Upstream's version loads language files using Vite and Node APIs that the engine does not need.

## Updating the engine

1. Check out the new upstream commit and run its tests.
2. Copy the files listed in `UPSTREAM.json`. Do not edit them.
3. Update the commit, version, date and hashes in `UPSTREAM.json`.
4. Run `pnpm test` and `pnpm challenges:validate`. Engine changes can move measured results, so review any challenge whose outcome changed.
5. If results changed, raise the version of the affected challenges.
