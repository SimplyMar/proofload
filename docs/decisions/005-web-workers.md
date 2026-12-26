# ADR-005: Run each scenario in its own web worker

- **Date:** 26 December 2026
- **Status:** Accepted

## Context

A scenario takes about a second. Four of them on the main thread would freeze the page.

## Decision

Start one worker per scenario, and use at most one fewer than the number of processor cores. Stop workers to cancel. Give each a one-minute limit.

## Consequences

- The page stays responsive, and results arrive several times faster.
- Editing the design cancels a running test, so results always match a design.
- Stopping a worker discards partial results. That is intended.
