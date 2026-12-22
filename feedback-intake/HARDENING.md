# HARDENING

## What was done
- **Invalid-model-output gate:** model output is `unknown` until it passes `ModelExtractionSchema`. One retry, then fail closed with 502 `MODEL_OUTPUT_INVALID`; nothing is stored. Zod issues are logged server-side, not returned to the client.
- **Model can't touch identity:** content is spread first, then code-owned `id/submittedAt/status/text`; the final record is re-parsed with `FeedbackRecordSchema` before saving. Unknown model keys are stripped.
- **Input validation at the edge:** strict schema (trim, non-empty, ≤2000 chars, unknown fields rejected) via a Zod pipe; 400 with field paths.
- **Provider failure path:** 15s client timeout, SDK retry capped at 1, app-level retry capped at 1 → bounded latency and cost; Lambda timeout set above that.
- **Prompt-injection posture:** feedback is wrapped in tags and declared untrusted; forced tool-use constrains the shape; the schema constrains the values.
- **Tightened after first pass:** added `strict()` on inputs, single-line summary rule, a status-update path that re-validates the record, API Gateway throttling in the CDK stack, and the `/stats` route ordering fix (before `:id`).

## Before production
- CI gates: typecheck, tests, lint, dependency audit, `cdk synth`/`cdk-nag`.
- Real persistence (DynamoDB adapter behind `FeedbackRepository`) + contract tests against it.
- End-to-end tests with a recorded/real model, plus an eval set to track extraction quality and drift.
- Promotion with approvals (dev → staging → prod), Lambda alias traffic shifting (canary) and one-step rollback by repointing the `live` alias.
- Observability: structured logs with request ids, metrics for invalid-output rate / retry rate / latency / model cost, alarms.
- Auth, per-user rate limiting, PII handling/retention for stored feedback text, idempotency keys on submit.

These were left out because the brief scopes this to ~4–5 hours and lists CI, auth, observability and persistence as non-goals; the core risk (untrusted model output) is addressed and tested.
