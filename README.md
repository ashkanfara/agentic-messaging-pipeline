# agentic-messaging-pipeline

A sanitized, from-scratch reference implementation of an LLM-agent social
messaging pipeline: deterministic guardrails, an LLM agent with a
sentinel-token convention for ignore/like/escalate decisions,
retrieval-augmented factual answering, an evaluation harness with a real
measured before/after result, structured observability, containerization +
CI, and an escalation-review tool exposed to both a CLI and an MCP client.

**This is not the production system.** It is built from scratch with
synthetic data and a fictional business ("Northline Studio," a made-up
cohort-based online course company) to demonstrate the same architecture
patterns without exposing any real workflow JSON, prompts, credentials,
webhook URLs, or customer data. See `LIMITATIONS.md` for exactly what is
and isn't proven by this repo, and the root project's `claims-earned.md`
for which capabilities are currently safe to describe as genuinely
evidenced.

## Why this exists

Production experience: a real Instagram DM/comment automation built on
n8n + a Claude agent node + Postgres-backed memory, processing live
traffic across a small set of real conversations (341 recorded executions
across a handful of real people, not hundreds of users — see
`LIMITATIONS.md` for why that distinction matters). That system stays
private. This repo reimplements the same architecture patterns in plain,
readable Node.js so the design can be reviewed, tested, and extended
without touching anything real.

## Architecture

See `ARCHITECTURE.md` for the full diagram and the reasoning behind every
component. In one line: inbound message → deterministic guardrails
(echo filter → blocklist → opt-out detection) → optional retrieval
(TF-IDF over a synthetic catalogue) → LLM agent (sentinel-token
ignore/like/escalate/reply) → structured event log → (if escalated) a
queue two separate consumers — a CLI and an MCP server — both read from.

## Quick start

```bash
npm install
cp .env.example .env      # defaults to a mock LLM provider, no API key needed
npm test                  # 41 unit/integration tests
npm run eval:baseline     # evaluation harness with retrieval OFF
npm run eval:post-rag     # same test set with retrieval ON
npm run eval:compare      # writes eval/results/comparison.md
npm start                 # runs the reference HTTP server on :8080
```

With the server running in another terminal:

```bash
curl -X POST localhost:8080/webhook -H 'content-type: application/json' \
  -d '{"id":"1","senderId":"u1","channel":"dm","text":"how much does the payment plan cost"}'

npm run review -- list                 # CLI: list open human escalations
node src/mcp/server.js                 # MCP server (stdio) — see docs/interview-briefs/06-mcp-decision.md
```

### Docker

```bash
docker build -t agentic-messaging-pipeline .
docker run -p 8080:8080 agentic-messaging-pipeline
```

Verified locally: image builds, container serves `/healthz`, `/webhook`,
`/metrics`, `/escalations` correctly, and the full MCP + CLI escalation
flow works against the containerized server. Not yet deployed to any real
cloud account — see `deploy/apprunner/README.md` for exactly why and what
the honest remaining gap is.

## Real, measured evaluation result

Same 24-case labeled synthetic test set, run twice through the identical
routing/guardrail pipeline — once with retrieval disabled, once enabled:

| Metric | Baseline (no RAG) | Post-RAG |
|---|---|---|
| Routing accuracy | 1.0 | 1.0 |
| False escalation rate | 0 | 0 |
| Missed escalation rate | 0 | 0 |
| **Factual answer accuracy** | **0** | **0.875** |

Full breakdown, including the one case that still fails and *why*
(a real, diagnosed TF-IDF document-length-normalization bias, not a
mystery), is in `eval/results/comparison.md` and
`docs/interview-briefs/03-post-rag-evaluation.md`.

## Repository layout

```
src/
  guardrails/     deterministic pre-agent checks (blocklist, opt-out, echo filter, sentinel tokens)
  llm/            provider interface + MockProvider (default, offline) + AnthropicProvider (real, untested here)
  agent/          persona prompts + the thin agent orchestration layer
  routing/        the single entry point every inbound message passes through
  rag/            synthetic catalogue, chunking, from-scratch TF-IDF retrieval
  buffer/         DESIGNED, NOT DEPLOYED — the async batching redesign, tested but not wired into routing
  observability/  structured event schema + logger
  escalation/     human-escalation queue (shared by the CLI and the MCP server)
  server/         Express app exposing /webhook, /healthz, /metrics, /escalations
  mcp/            MCP server — second consumer of the escalation queue + catalogue
eval/             labeled test set, harness, metrics, baseline/post-RAG results + comparison
scripts/          review-escalations.js — the CLI, first consumer of the escalation queue
tests/            41 unit/integration tests (node:test, no external test framework)
docs/             architecture detail + one interview brief per build stage
deploy/apprunner/ real deployment config + steps, honestly marked "not deployed" and why
```

## What's proven vs. not

See `LIMITATIONS.md`. Short version: every number in this README came from
an actual test run in this environment tonight, against `MockProvider` (a
deterministic stand-in for Claude, not a live API call — no key was used,
no billing incurred). Real-Claude behavior, real AWS deployment, and real
Instagram integration are all explicitly out of scope for this repo and
are not claimed as tested here.
