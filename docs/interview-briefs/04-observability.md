# Interview brief: observability

**What was built:** a canonical, flat event schema
(`src/observability/eventSchema.js`) capturing one record per handled
message — outcome, routing decision, retrieval used + top score, latency,
error type/message, timestamp — and a logger
(`src/observability/logger.js`) that writes newline-delimited JSON to
stdout by default (pluggable `sink` for tests), plus an in-memory
`summary()` (total, breakdown by outcome, average latency, error rate)
exposed at `GET /metrics`.

**Why:** you cannot honestly claim a system works without being able to
show what it actually did — which messages got escalated and why, how
often retrieval fired, what latency looks like, what's erroring. The
existing architecture had zero of this before this stage; every outcome
was invisible outside of manually reading logs line by line.

**Architecture decision — structured event log, not a full observability
stack:** rejected OpenTelemetry/Prometheus/Grafana as disproportionate for
this system's actual traffic and team size (one person). A structured
JSON-lines log to stdout is something any log aggregator (CloudWatch on
App Runner, the actual deployment target) picks up with zero extra
infrastructure, and the `/metrics` endpoint gives a live summary without
needing a separate metrics database. This is explicitly the "avoid fake
enterprise complexity" call from the plan.

**Privacy decision:** the event schema never includes raw message text.
`LOG_VERBOSE` exists as an explicit, off-by-default guard for local
debugging only — `EventLogger.log()` strips any `_debugMessageText` field
unless verbose is on, and verbose must stay false in any shared or
deployed environment (documented in `.env.example`).

**Alternatives considered:** per-request distributed tracing (rejected —
no multi-service fan-out exists here to trace across); a real time-series
database for metrics (rejected — `/metrics` returning a live in-memory
summary is sufficient at this scale and adds no operational burden).

**Failure modes:** the in-memory summary resets on process restart — fine
for a single-instance reference service, would need a real metrics
backend (CloudWatch metrics, or similar) the moment this ran with more than
one instance or needed historical trend data. Stated as a scale trigger,
not silently assumed away.

**How it was tested:** `tests/observability.test.js` — verifies
`summary()` aggregates outcomes/latency/error-rate correctly on hand-built
event sequences, and verifies the verbose-flag stripping behavior in both
directions. `tests/router.test.js` and `tests/server.test.js` both assert
real events get logged with the right fields when messages actually flow
through the system, not just in isolation.

**What you should be able to explain/demonstrate yourself:** why message
text is never in the event schema, unprompted; what `LOG_VERBOSE` does and
why it defaults to false; the exact point at which you'd need to graduate
from this to a real metrics backend; how to read the `/metrics` output to
answer "is the retrieval layer actually being used" (via `retrievalUsed`
counts) without looking at code.
