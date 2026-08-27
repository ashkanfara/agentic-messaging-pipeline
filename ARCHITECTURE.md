# Architecture

Two diagrams, deliberately kept separate, because they describe two
different things:

1. **The original system** — real, private, ran live. Shown here only at
   an architecture level (no prompts, credentials, or webhook URLs), for
   context on what this repository is a reference implementation *of*.
2. **This repository** — synthetic, built from scratch, fully tested here.

**The reference implementation below was never deployed as part of the
original system.** It re-implements the same architectural pattern with
new components (RAG, the evaluation harness, observability, the escalation
queue, MCP) that did not exist in the original.

## 1. The original system (proven live, private, not in this repo)

```mermaid
flowchart TD
    IG["Instagram DM / comment<br/>(Meta webhook)"] --> N8N["n8n workflow<br/>(orchestration)"]
    N8N --> GUARD["Deterministic guardrails<br/>(blocklist, echo filter,<br/>sentinel-token convention)"]
    GUARD --> AGENT["LangChain Agent node<br/>+ Claude chat model"]
    AGENT --> MEM[("Postgres-backed<br/>conversational memory<br/>(windowed)")]
    AGENT --> REPLY["Reply sent via<br/>Instagram Graph API"]

    classDef proven fill:#e7f2ea,stroke:#2f7d4f,color:#1c1e22;
    class IG,N8N,GUARD,AGENT,MEM,REPLY proven;
```

341 recorded executions across 6 distinct real people. This system's code,
prompts, workflow export, and credentials are not in this repository and
never will be — see `LIMITATIONS.md`. A batching/de-duplication redesign
for this system was designed and tested (`src/buffer/bufferQueue.js`
below) but never deployed into it.

## 2. This repository — sanitized reference implementation

```mermaid
flowchart TD
    IN["Inbound message<br/>(webhook POST, synthetic contract)"] --> ECHO{"Echo filter:<br/>senderId == own account?"}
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
main request/response cycle. Everything in this second diagram is new
code, written from scratch for this repository, and tested here — none of
it describes what ran in diagram 1.

## Why guardrails run before the LLM, not after

Cost (skip the API call entirely when a cheap rule already has the
answer) and safety (opt-out and echo-suppression must never depend on a
model "deciding" correctly — a wrong LLM judgment call on those two paths
is a real compliance/reputational risk, not just a UX bug). This pattern
carries over from the original system, which is where it was first needed.

## Why retrieval is a pluggable interface, not baked into the agent

`Agent` takes an optional `retrievedContext` string and has zero opinion on
where it came from. That's what let the evaluation harness run the exact
same agent code twice — retrieval off, retrieval on — and attribute the
measured accuracy difference to retrieval alone, rather than to some other
change made at the same time. See `eval/harness.js`.

## Why TF-IDF instead of embeddings for retrieval

See `docs/design-notes/02-rag-implementation.md` for the full reasoning,
alternatives considered, and the honest limitation this implies (lexical
retrieval cannot bridge a genuine vocabulary/synonym gap the way
embeddings can — this was found empirically during evaluation, not
assumed).

## Why the buffer/redesign (`src/buffer/`) is not wired in

It is tested, real code, deliberately not connected to `src/routing/router.js`.
See the header comment in `src/buffer/bufferQueue.js` for the reason: it
needs a durable queue and a latency-vs-coherence trade-off decision that
was not worth making without real traffic volume to justify it.

## Why MCP exists here at all

The default answer for a single-consumer system is "skip it." MCP was
only built because a genuine second consumer exists:
`scripts/review-escalations.js` (a CLI, which closes a real gap —
escalated conversations previously had nowhere to be reviewed —
independent of MCP) and `src/mcp/server.js` (MCP tools over the same
HTTP API) both read from the same `EscalationStore`, verified working
end-to-end in `tests/mcp.smoke.js`. Full reasoning, including how strong
this justification actually is, in `docs/design-notes/06-mcp-decision.md`.
