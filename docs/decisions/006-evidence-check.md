# ADR-006: Check every AI statement against an evidence list

- **Date:** 26 December 2026
- **Status:** Accepted

## Context

AI can sound certain and be wrong. One invented number would cost the learner's trust.

## Decision

Code gives every fact an id before the AI is called: measurements, rule results, targets, rubric items and answers. Each finding must cite these ids. Before showing a review, we remove statements that:

- cite nothing, only the rubric, or an unknown id;
- name a component that is not in the design;
- state a number that is not in the evidence with the same unit.

A "critical" finding without a failed check becomes "medium". The learner sees how many statements were removed.

## Consequences

- Some correct statements are removed, for example a sum the AI worked out itself. We prefer that to showing invented ones.
- The check cannot judge meaning. See the limits in the [architecture guide](../architecture/README.md).
