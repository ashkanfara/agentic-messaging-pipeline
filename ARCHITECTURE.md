# Architecture

## Request flow

```mermaid
flowchart TD
    IN["Inbound message<br/>(webhook POST)"] --> ECHO{"Echo filter:<br/>senderId == own account?"}
    ECHO -- yes --> DROP1["Dropped — echo_dropped<br/>(no LLM call)"]
    ECHO -- no --> BLOCK{"Blocklist:<br/>sender already blocked?"}
    BLOCK -- yes --> DROP2["Dropped — blocked<br/>(no LLM call)"]
    BLOCK -- no --> OPTOUT{"Opt-out phrase<br/>detected?"}
    OPTOUT -- yes --> BLOCKNOW["Block sender + reply<br/>opted_out (no LLM call)"]
    OPTOUT -- no --> RETRIEVE{"Retrieval enabled?"}
    RETRIEVE -- yes --> TFIDF["TF-IDF search over<br/>synthetic catalogue"]
    RETRIEVE -- no --> AGENT
    TFIDF --> AGENT["LLM agent call<br/>(MockProvider or AnthropicProvider)<br/>+ retrieved context if any"]
    AGENT --> SENTINEL{"Sentinel token?"}
    SENTINEL -- "[IGNORE]" --> OUT_IGNORE["ignored"]
    SENTINEL -- "[LIKE]" --> OUT_LIKE["liked"]
    SENTINEL -- "[ESCALATE]" --> ESC["Record in EscalationStore<br/>-> escalated"]
    SENTINEL -- "plain text" --> OUT_REPLY["replied"]

    DROP1 & DROP2 & BLOCKNOW & OUT_IGNORE & OUT_LIKE & ESC & OUT_REPLY --> LOG["EventLogger:<br/>outcome, latency, retrieval used,<br/>routing decision, errors"]

    ESC -.-> QUEUE[("Escalation queue")]
    QUEUE -.-> CLI["scripts/review-escalations.js<br/>(consumer #1: CLI)"]
    QUEUE -.-> MCP["src/mcp/server.js<br/>(consumer #2: MCP tools)"]

    classDef deterministic fill:#e7f2ea,stroke:#2f7d4f,color:#1c1e22;
    classDef llm fill:#f2e6d4,stroke:#8a5a2b,color:#1c1e22;
    classDef sup fill:#efeee7,stroke:#8d887c,color:#1c1e22,stroke-dasharray:3 3;
    class ECHO,BLOCK,OPTOUT,DROP1,DROP2,BLOCKNOW deterministic;
    class RETRIEVE,TFIDF,AGENT,SENTINEL,OUT_IGNORE,OUT_LIKE,ESC,OUT_REPLY llm;
    class QUEUE,CLI,MCP sup;
```

Green = deterministic, never depends on an LLM call being "right." Tan = the
LLM-dependent path. Dashed = downstream of an escalation, not part of the
main request/response cycle.

## Why guardrails run before the LLM, not after

Cost (skip the API call entirely when a cheap rule already has the
answer) and safety (opt-out and echo-suppression must never depend on a
model "deciding" correctly — a wrong LLM judgment call on those two paths
is a real compliance/reputational risk, not just a UX bug).

## Why retrieval is a pluggable interface, not baked into the agent

`Agent` takes an optional `retrievedContext` string and has zero opinion on
where it came from. That's what let the evaluation harness run the exact
same agent code twice — retrieval off, retrieval on — and attribute the
measured accuracy difference to retrieval alone, rather than to some other
change made at the same time. See `eval/harness.js`.

## Why TF-IDF instead of embeddings for retrieval

See `docs/interview-briefs/02-rag-implementation.md` for the full
reasoning, alternatives considered, and the honest limitation this
implies (lexical retrieval cannot bridge a genuine vocabulary/synonym gap
the way embeddings can — this was found empirically during evaluation, not
assumed).

## Why the buffer/redesign (`src/buffer/`) is not wired in

It is tested, real code, deliberately not connected to `src/routing/router.js`.
See the header comment in `src/buffer/bufferQueue.js` for the honest reason:
it needs a durable queue and a latency-vs-coherence trade-off decision that
was not worth making without real traffic volume to justify it.

## Why MCP exists here at all

The default answer for a single-consumer system is "skip it" — see the
audit's justification table. MCP was only built because a genuine second
consumer exists: `scripts/review-escalations.js` (a CLI) and
`src/mcp/server.js` (MCP tools) both read from the same
`EscalationStore`-backed HTTP API, verified working end-to-end in
`tests/mcp.smoke.js`. Full reasoning in
`docs/interview-briefs/06-mcp-decision.md`.
