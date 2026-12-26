# ADR-008: Keep challenges as validated files under the MIT licence

- **Date:** 26 December 2026
- **Status:** Accepted

## Decision

A challenge is a folder of JSON files. CI checks the format, then runs every solution and flawed design and compares the results with what the author expects. Code and content share the MIT licence.

## Consequences

- People can contribute without knowing the code, and wrong expectations are caught by measurement.
- One licence is simple for contributors, but content can be reused without sharing changes.
- An engine update can change results. Validation shows which challenges need attention.
