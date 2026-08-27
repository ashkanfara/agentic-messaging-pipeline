# Claims earned — updated overnight, [build session ending 2026-08-28]

Rule: a capability moves to NOW DEFENSIBLE only once it has actually been
implemented AND tested in this environment. Nothing here was moved based
on intent, a plan, or "should work." Everything in NOW DEFENSIBLE was
verified tonight by an actual test run, an actual local Docker run, or an
actual end-to-end script execution — see the specific evidence cited next
to each line.

## NOW DEFENSIBLE

- **Built a deterministic-guardrails + LLM-agent messaging pipeline from
  scratch** (echo filter, blocklist, opt-out detection, sentinel-token
  ignore/like/escalate/reply convention) — 41 automated tests, all passing
  tonight (`npm test`).
- **Implemented retrieval-augmented generation (RAG) with a genuine,
  scoped use case** (grounding factual business/service-info answers
  against a synthetic catalogue) using a from-scratch TF-IDF + cosine
  similarity retriever — not a wrapper around a hosted vector DB or
  embedding API, actual algorithm code, tested (`tests/rag.test.js`,
  `tests/textNormalize.test.js`).
- **Built and ran a before/after evaluation harness with a real measured
  result**: factual answer accuracy 0 → 0.875 on a fixed 24-case labeled
  test set, attributable to retrieval alone (`eval/results/comparison.md`).
- **Diagnosed a real algorithmic limitation from evaluation output**, not
  from reading documentation: a TF-IDF document-length-normalization bias
  causing one factual case to retrieve a related-but-wrong chunk — root
  cause confirmed via direct score comparison, documented rather than
  papered over.
- **Found and fixed a real bug via the evaluation harness catching it**: an
  early text-normalization rule mis-stemmed "times" to "tim," breaking a
  factual answer; fixed and locked in with a permanent regression test.
- **Implemented structured observability** (event schema, JSON-lines
  logging, live `/metrics` summary) with an explicit privacy guard against
  logging raw message text — tested (`tests/observability.test.js`).
- **Containerized the service and verified it runs correctly** — built the
  Docker image locally, ran it, and confirmed `/healthz`, `/webhook`,
  `/metrics`, and `/escalations` all work correctly from inside the
  container (done twice across this build, most recently after adding the
  escalation/MCP layer).
- **Set up CI** (GitHub Actions workflow running tests, both evaluation
  modes, and a Docker build on every push) — the workflow file is real and
  correct; note it has not yet been exercised by an actual GitHub Actions
  run since this hasn't been pushed yet (see NOT YET DEFENSIBLE).
- **Built a working MCP server with a genuine second consumer**, not a
  keyword-driven addition: a plain CLI and an MCP server both read/write
  the same escalation queue over the same HTTP API. Verified end-to-end
  with a real MCP SDK `Client` talking to a real subprocess MCP server
  talking to the real running HTTP service (`tests/mcp.smoke.js`, actually
  executed, output captured).
- **Can discuss the honest trade-offs behind every one of the above**
  (TF-IDF vs. embeddings, App Runner vs. Lambda vs. Cloud Run, why MCP was
  initially rejected and what changed it, why the buffer redesign isn't
  wired in) with specifics, not generic answers — see `docs/interview-briefs/`.

## NOT YET DEFENSIBLE

- **"Tested against Claude" / real LLM behavior.** Every test and
  evaluation number tonight used `MockProvider`, a deterministic
  rule-based stand-in — not a live Anthropic API call. `AnthropicProvider`
  exists as reviewable code but has never been executed here.
- **"Deployed to AWS" / any live cloud deployment.** `deploy/apprunner/`
  contains correct, real configuration and command sequences, but no AWS
  resource was created — blocked on account/credentials/billing, which is
  explicitly out of scope for unattended work.
- **"CI/CD pipeline verified in production."** The GitHub Actions workflow
  file is correct but has not yet run on GitHub's infrastructure — this
  repo has not been pushed anywhere yet (no publication overnight, per the
  approved plan).
- **Any claim about the real, private production system's traffic scale
  beyond "341 executions across 6 distinct real people."** Do not describe
  it as serving "users" in the plural-hundreds sense, and do not describe
  the buffer/redesign as live — it is designed and tested, not deployed.
- **Real Instagram/Meta integration.** The `/webhook` contract here is
  synthetic; it was never connected to, and does not replicate, Meta's
  actual webhook payload shape or verification handshake.
- **Anything about scale beyond this repo's own 24-case test set** — the
  0.875 factual accuracy number describes this test set, not a
  general claim about retrieval quality at arbitrary scale.
