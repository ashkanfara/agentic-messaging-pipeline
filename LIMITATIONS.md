# Limitations — read this before citing this repo as evidence of anything

## What this repo is

A from-scratch, synthetic-data reference implementation of the same
*architecture patterns* used in a real, private production system. It is
not that system, does not contain any of its code, prompts, workflow JSON,
or data, and was built without ever copying-then-sanitizing anything real.

## What this repo does NOT prove

- **It does not prove real Claude API behavior.** Every test, every
  evaluation number in `eval/results/`, and the Docker/MCP smoke tests all
  ran against `MockProvider` — a fixed, rule-based stand-in (see
  `src/llm/mockProvider.js`). `src/llm/anthropicProvider.js` exists and is
  reviewable, but it has never been executed in this environment; no API
  key was used and no billing was incurred. Do not describe this repo as
  "tested against Claude."
- **It does not prove a real AWS deployment.** `deploy/apprunner/` contains
  real, correct configuration and command sequences, but no AWS resource
  was created — see `deploy/apprunner/README.md` for why, stated plainly
  rather than glossed over.
- **It does not prove Instagram/Meta integration.** The `/webhook` endpoint
  is a synthetic contract (`{id, senderId, text, channel}`), not a
  replica of Meta's actual webhook payload, signature verification, or
  verify-token handshake. Wiring this to a real account is out of scope.
- **The evaluation numbers describe THIS system, on THIS 24-case synthetic
  test set.** They are a real, reproducible measurement of THIS
  implementation's behavior — not a claim about production traffic volume,
  not a claim about how a larger or differently-phrased test set would
  score, and not a claim about how a real Claude call would perform on the
  same cases.

## What this repo DOES genuinely prove

- The routing/guardrail/agent/retrieval/observability/escalation code is
  real, tested (41 automated tests), and was run end-to-end multiple times
  in this environment — as a Node process, inside a built Docker container,
  and via a real MCP client talking to a real MCP server subprocess talking
  to the real running HTTP service.
- The RAG implementation measurably changed a real, checkable metric on a
  fixed test set (factual accuracy 0 → 0.875), not an assumed improvement.
- A genuine TF-IDF limitation (document-length-normalization bias causing
  one factual case to retrieve the wrong-but-related chunk) was found by
  running the evaluation, diagnosed, and documented rather than tuned away
  to force a nicer number. See `eval/results/comparison.md`.
- The MCP server has a genuine second consumer (the CLI), both verified
  working against the same escalation queue.

## Production-system evidence boundary (referenced from the resume/LinkedIn work)

The real, private system processed live Instagram traffic across a small
set of real conversations — 341 recorded executions across 6 distinct real
people, counted read-only and privacy-safely from the real execution
database, in the period this was operated. This is stated as a factual
count of executions and distinct people, not as a claim of "hundreds of
users" or a reliability SLA. Do not use "341" in a way that implies scale
beyond that.
