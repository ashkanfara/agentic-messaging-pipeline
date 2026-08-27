# agentic-messaging-pipeline

A social-media messaging agent has to make small judgment calls constantly
— is this spam, a complaint, a question with a factual answer, or nothing
worth replying to — while never getting the two calls that actually matter
wrong: don't ignore someone who explicitly asked to be left alone, and
don't let the model improvise on things a human should see instead. This
repo is a from-scratch, synthetic-data implementation of that problem:
deterministic guardrails for the decisions that can't be left to a model,
an LLM agent for the ones that can, retrieval for grounding factual
answers, and an evaluation harness that actually measures whether
retrieval helped instead of assuming it.

It's a reference implementation, not a demo repo — every claim in this
README is something that was actually run and checked in this
environment (see the evaluation section and `LIMITATIONS.md` for exactly
what "checked" does and doesn't cover).

## Where this comes from, and what's actually in this repo

To avoid the two things that make portfolio repos untrustworthy — quietly
implying a toy project is production-proven, or quietly implying a real
system's internals are exposed — the evidence here is split into four
explicit categories. Nothing below blurs them.

**A. The original system (real, proven, stays private).** A live
Instagram DM/comment automation: Meta webhook → n8n orchestration → a
LangChain Agent node backed by Claude → Postgres-backed conversational
memory → deterministic guardrails around the model. 341 recorded
executions across 6 distinct real people. Its code, prompts, workflow
export, and credentials are not, and will never be, in this repository.

**B. A redesign of that system (designed and tested, never deployed).**
Operating the system above surfaced two real failure modes — several
quick messages from one person getting several disjointed replies instead
of one, and no de-duplication of which answer had already been sent. An
async batching/de-duplication redesign (`src/buffer/bufferQueue.js`) was
built and tested to address this. It was never wired into the live
system — see `ARCHITECTURE.md` for why.

**C. This reference implementation (new, synthetic, tested here).**
Everything else in this repo: the guardrails/agent/routing code
reimplemented from scratch, retrieval-augmented factual answering over a
synthetic business catalogue, an evaluation harness with a real measured
before/after result, structured observability, Docker + CI, and an
escalation-review capability exposed to both a CLI and an MCP server. All
of it built with a fictional business ("Northline Studio," a made-up
cohort-based online course company) and none of it copied from A or B.

**D. Prepared but not proven.** Real deployment configuration for AWS App
Runner exists (`deploy/apprunner/`) but no AWS resource was created — no
account/credentials were available, and creating one is explicitly out of
scope here. The GitHub Actions CI workflow is correct but has not yet run
on GitHub's infrastructure (this repo isn't pushed anywhere yet). Every
test and evaluation number below used a deterministic mock LLM, not a real
Claude API call — see "The evaluation result" below and `LIMITATIONS.md`.

## Architecture

`ARCHITECTURE.md` has both diagrams — the original system's high-level
shape (category A) and this repo's actual request flow (category C) —
kept visually and textually separate, with the reasoning behind every
design decision (why guardrails run before the LLM, why retrieval is
pluggable, why the buffer redesign isn't wired in, why MCP was built at
all).

## Quick start

```bash
npm install
cp .env.example .env      # defaults to a mock LLM provider, no API key needed
npm test                  # 50 automated tests
npm run eval:baseline     # evaluation harness with retrieval OFF
npm run eval:post-rag     # same test set with retrieval ON
npm run eval:compare      # writes eval/results/comparison.md
npm start                 # runs the reference HTTP server on :8080
```

With the server running in another terminal:

```bash
curl -X POST localhost:8080/webhook -H 'content-type: application/json' \
  -d '{"id":"1","senderId":"u1","channel":"dm","text":"how much does the payment plan cost"}'

npm run review -- list     # CLI: list open human escalations
node src/mcp/server.js     # MCP server (stdio) — see docs/design-notes/06-mcp-decision.md
```

### Docker

```bash
docker build -t agentic-messaging-pipeline .
docker run -p 8080:8080 agentic-messaging-pipeline
```

Verified locally: the image builds, the container serves `/healthz`,
`/webhook`, `/metrics`, and `/escalations` correctly, and the full MCP +
CLI escalation flow works against the containerized server. Not deployed
to any real cloud account — see `deploy/apprunner/README.md`.

## The evaluation result, and what it actually measures

```
                          Baseline (no RAG)   Post-RAG
Routing accuracy               1.0              1.0
False escalation rate          0                0
Missed escalation rate         0                0
Factual answer accuracy        0                0.875
```

**What was measured:** a fixed set of 24 hand-labeled synthetic test
messages (`eval/dataset/test_set.json`) — spam, complaints, compliments,
greetings, opt-outs, and 8 factual questions about the synthetic
catalogue (pricing, schedule, refund policy, etc.), plus 2 factual-shaped
questions the catalogue deliberately doesn't cover. The exact same 24
messages were run through the exact same routing/agent code twice: once
with the retrieval layer disabled, once enabled. Factual accuracy is
scored by simple substring match — did the reply contain one of a
predefined set of correct-answer phrases (e.g. `"$450"` for the
Foundations pricing question).

**Why baseline is exactly 0, not just low:** with no retrieval, the mock
agent has no source of catalogue facts at all, so it always falls back to
a generic non-committal answer that can't contain the expected substring
by construction. This isn't a weak baseline chosen to flatter the
comparison — it's what "no grounding" necessarily looks like once you
score by "did it state the correct fact."

**Why 0.875 should not be read as "RAG gives 87.5% accuracy" in
general:** this number describes 24 specific synthetic test cases run
against a deterministic mock LLM (see below) — it is not a benchmark
result, not a claim about a larger or differently-phrased question set,
and not a claim about how a real Claude call would score on the same
cases.

**The mock LLM, stated plainly:** every number above came from
`MockProvider` (`src/llm/mockProvider.js`), a fixed, rule-based stand-in
used so this evaluation is reproducible in CI with no API key, no cost,
and no network dependency. It is not a claim that this behaves like
Claude. `src/llm/anthropicProvider.js` is the real path and has never been
executed in this environment.

**The remaining failure, kept visible on purpose:** one factual case
(`factual-price-1`, "how much does the Foundations course cost?") still
retrieves the wrong-but-related chunk even with RAG enabled. Root cause: a
real TF-IDF document-length-normalization bias — a shorter chunk sharing
the same three query terms scores marginally higher than the longer,
actually-correct chunk. This is diagnosed and left visible in
`eval/results/comparison.md` rather than tuned away to reach 100%; full
explanation in `docs/design-notes/03-post-rag-evaluation.md`.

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
tests/            50 automated tests (node:test, no external test framework)
docs/             architecture detail + one design note per build stage
deploy/apprunner/ real deployment config + steps, honestly marked "not deployed" and why
```

## Limitations

`LIMITATIONS.md` has the full, direct list of what this repo does and does
not prove. Read it before treating anything here as evidence of production
experience beyond what category A above already states.
