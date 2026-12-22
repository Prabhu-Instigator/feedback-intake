# Feedback Intake Service

NestJS API + React dashboard. Freeform feedback goes in → an AI model extracts a structured summary → the result is validated against a Zod contract → stored (in memory) → shown in a dashboard.

Docs: [PLAN.md](PLAN.md) · [HARDENING.md](HARDENING.md) · [DECISIONS.md](DECISIONS.md)

## Run locally

Requires Node 20+.

```bash
npm install
cp .env.example .env        # optional; see "AI provider" below
npm run dev:api             # http://localhost:3000/api
npm run dev:web             # http://localhost:5173  (proxies /api to :3000)
npm test                    # acceptance scenarios from PLAN.md
npm run typecheck
```

Try it:

```bash
curl -s -X POST localhost:3000/api/feedback -H 'content-type: application/json' \
  -d '{"text":"The app crashes whenever I upload a photo."}'
curl -s localhost:3000/api/feedback
curl -s localhost:3000/api/feedback/stats
```

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/feedback` | `{ text }` → `FeedbackRecord` (201). 400 bad input · 502 model output unusable |
| GET | `/api/feedback` | List records, newest first |
| GET | `/api/feedback/:id` | One record (404 if missing) |
| PATCH | `/api/feedback/:id/status` | `{ status }` – moves a record new → triaged → resolved |
| GET | `/api/feedback/stats` | Aggregates for the dashboard |

## AI provider — what is real and what is fake

- **Real:** if `ANTHROPIC_API_KEY` is set, `AnthropicExtractor` calls Claude using forced tool-use (model via `ANTHROPIC_MODEL`).
- **STUBBED:** with no key (or `EXTRACTOR=mock`) a keyword-based `MockExtractor` is used so it runs offline. Its output is crude heuristics, not AI. Include `[mock:invalid]` in the text to see the invalid-output gate return a 502.
- Unit/acceptance tests never call a real model; they inject a fake extractor.
- **Storage is in-memory:** data is lost on restart. Persistence seam: `FeedbackRepository`.
- **`infra/` is not deployed and has not been synthesised** (see DECISIONS.md).
- No auth, by design (non-goal).

## Layout

```
api/    NestJS + Zod   (src/feedback/*: schema, extractor, service, repository, controller; test/: scenarios)
web/    React + Vite + Pico CSS   (imports the Zod types from api, type-only)
infra/  AWS CDK (TypeScript) — described, not deployed
```
