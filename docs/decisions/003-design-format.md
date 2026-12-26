# ADR-003: Use the LoadSketch design format inside our own envelope

- **Date:** 26 December 2026
- **Status:** Accepted

## Context

We need one format for editing, saving, testing and reviewing designs. The engine already has one.

## Decision

Keep `loadsketch/design@1` for the architecture, limited to the fields we support. Wrap it in a `DesignDocument` with our own schema version, challenge id and challenge version.

## Consequences

- There is no translation step that could change what is tested.
- Exported files need our envelope removed before LoadSketch can open them.
- If we replace the engine, we must convert saved designs. The envelope's version makes that possible.

## Rejected

- **A neutral format with converters:** more code and more room for mistakes, with no second engine to justify it.
