# ADR-001: Build a separate application

- **Date:** 26 December 2026
- **Status:** Accepted, to be revisited after the review experiment

## Context

LoadSketch and Breakscale already offer a canvas, a simulator and lessons. Our idea is a review that combines simulation evidence, a rubric and the learner's own explanation. It could be contributed upstream or built separately.

## Decision

Build a separate application that reuses the LoadSketch engine.

## Why

- The review needs its own flow: predict, build, test, explain, review and retry.
- Challenges need rubrics, flawed examples and several valid solutions.
- Learning by building is one of the project's goals.

## Consequences

- We maintain our own canvas and content.
- We have not yet discussed this with the upstream maintainers. We should, and offer useful fixes back.
- The plan called for a review experiment with learners before building the application. The application is being built first, so the value of the review is still unproven. See [the evaluation guide](../../evals/README.md).

## Rejected

- **Contributing the review upstream first:** still possible later, but it depends on another project's direction.
- **A long-lived fork:** high merge cost for little benefit.
