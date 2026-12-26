# ADR-002: Vendor a pinned copy of the LoadSketch engine

- **Date:** 26 December 2026
- **Status:** Accepted

## Context

LoadSketch is not published as a library, and its `main` branch changes often. Challenge results must be reproducible.

## Decision

Copy the engine and schema files, unmodified, into `packages/simulator-adapter/vendor/loadsketch`. Record the commit and a hash of every file. Only the adapter package may import them.

## Consequences

- Builds do not depend on upstream being available.
- Updates are deliberate and reviewed. The steps are in the adapter's README.
- The upstream licence and copyright notice stay with the files.

## Rejected

- **Git submodule:** brings in the whole upstream application and complicates cloning.
- **npm dependency on a git commit:** upstream does not export the engine as a package entry point.
