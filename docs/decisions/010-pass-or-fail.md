# ADR-010: Decide pass or fail with rules and measurements only

- **Date:** 26 December 2026
- **Status:** Accepted

## Decision

A design passes when no blocking rule fails and every target that applies is met. The rules cover valid connections, available components, fixed settings, read and write paths, and the complexity budget. Advice, such as avoiding a single service instance, never blocks a pass.

A scenario is skipped when the design does not have the component it tests. A target fails if nothing could be measured, for example the response time when every request failed.

## Consequences

- The result is the same with or without AI, and can be reproduced.
- Passing means the targets were met in this model. It does not mean that the reasoning was good. The questions and rubric cover that.
