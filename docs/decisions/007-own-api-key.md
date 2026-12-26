# ADR-007: Use the learner's own API key, for one visit

- **Date:** 26 December 2026
- **Status:** Accepted

## Context

AI reviews cost money, and we do not yet know whether they help.

## Decision

The AI review is optional. The learner enters their own key, and the browser calls the provider directly. The key stays in memory and is never saved. Before the first request, the page says what is sent and where.

Reviews use Anthropic's Claude Opus 5.6. If a safety check declines a harmless review, the API may try another Claude model, and the page shows which one answered.

## Consequences

- We pay nothing and store no secrets.
- Learners enter the key again on each visit, and many will not have one. The self-check and example review work without it.
- A malicious extension could read the key. The page says so and recommends a low spending limit.
- Anthropic's data retention rules apply to what is sent.

## Rejected

- **Our own proxy:** needs a server, abuse protection and a budget. Reconsider it once reviews are shown to help.
