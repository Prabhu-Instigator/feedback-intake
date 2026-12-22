# DECISIONS

## Key choices
| Decision | Why |
|---|---|
| NestJS + React (Vite) | Familiar stack; Nest gives DI, so the extractor and repository are swappable in tests and prod. |
| Zod as single contract; web imports the types (type-only) | One source of truth, no duplicated types, no extra shared package to build. |
| Validate model output as `unknown`, retry once, fail closed | A bad record in the store is worse than a 502 the client can retry. One retry fixes most transient format slips without runaway cost. |
| Model produces content fields only | Identity/time/status are system facts; a model must never be able to set them. |
| Forced tool-use for structured output | Strongest provider-side nudge toward the schema; still not trusted. |
| `Extractor` + `FeedbackRepository` interfaces | Tests inject fakes; DynamoDB and other providers drop in without touching the service. |
| Mock extractor when no key | Reviewers can run it offline; clearly labelled as fake. |
| Pico CSS | Brief asked for a framework but "functional beats polished"; classless CSS keeps the UI tiny. |
| Added `PATCH /status` and `/stats` | Needed for the "proportion resolved" aggregate and to make `status` meaningful. Kept tiny. |
| CDK: Lambda + HTTP API + DynamoDB + S3/CloudFront | Cheap, scale-to-zero fit for a low-volume intake service; alias gives simple rollback. |

## Known limitations
- In-memory store (lost on restart; wrong for multi-instance Lambda). IaC provisions a DynamoDB table that no adapter uses yet.
- Lambda would need to read the model key from Secrets Manager at cold start; the entry point currently reads `ANTHROPIC_API_KEY` from env only.
- `infra/` was written but not synthesised or deployed here; treat as a design sketch until `cdk synth` passes.
- Mock extractor is keyword-based and crude.
- No pagination on list; no dedup; no auth.

## With more time
DynamoDB adapter + secret loading, pagination, extraction eval set, CI pipeline with gated promotion, structured logging/metrics, e2e test through the UI.

## Where AI wrote code vs. where I made the calls
<!-- TODO (be honest — you will be asked about this live): -->
- **AI drafted:** <!-- e.g. boilerplate, Jest setup, CDK constructs, Pico UI markup -->
- **I decided:** <!-- e.g. what the model may/may not own, retry-once-then-502, scope cuts, schema additions, scenarios -->
- **I changed after reviewing AI output:** <!-- e.g. ... -->
