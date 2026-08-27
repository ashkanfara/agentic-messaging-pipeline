# Design note: MCP — the honest weak case, and what changed it

**The default answer was "skip MCP."** For a single-consumer system (one
webhook, one caller), wrapping internal functions as MCP tools adds a
protocol layer with no one else to use it — a genuine, unfavorable
architectural finding, not something softened to make the write-up look
better.

**What changed it:** building `src/escalation/store.js` — closing a real
gap that existed independently of MCP (an "escalated" outcome previously
had nowhere for a human to actually see it) — created a genuine second
consumer once a plain CLI (`scripts/review-escalations.js`) also needed to
read the same queue. Two independent clients of the same capability is
the condition that justifies building MCP at all.

**What was built:** `src/mcp/server.js`, exposing three tools over stdio —
`list_open_escalations`, `resolve_escalation`, and `ask_catalogue` (the
last one doubles as a way to demo retrieval through an MCP-compatible
client like Claude Desktop or Claude Code, not just via curl).

**Architecture — why the MCP server calls the HTTP API rather than
importing the store directly:** an MCP client (Claude Desktop, Claude
Code) runs as a genuinely separate process from the web server in any real
deployment. Importing `EscalationStore` directly into the MCP server would
give it its own, disconnected in-memory copy — it would "work" in a demo
but silently diverge from reality. Calling `PIPELINE_BASE_URL` over HTTP,
the same way the CLI does, is what makes this an honest second consumer
rather than a shortcut.

**Alternatives considered:** skip MCP entirely (the honest default, until
the escalation queue existed); build MCP tools directly wrapping business
logic with no real second consumer (rejected — exactly the kind of
keyword-driven addition this repo otherwise avoids); expose the escalation
queue only via a web dashboard (rejected — doesn't demonstrate MCP, which
was the actual goal here once justified).

**A caveat worth stating plainly:** at the original system's actual scale
(a handful of real conversations), a single person would just check the
CLI or a spreadsheet — they would not build an MCP server to review a
handful of escalations. This is built to demonstrate the pattern at a
scale where it would genuinely matter (a support queue large enough that
someone wants to query and act on it through their own tools, not a
custom dashboard), the same honesty applied to RAG's catalogue size in
`docs/design-notes/02-rag-implementation.md`. The two-consumer
architecture is real and tested; the business need for it at the size of
"Northline Studio" (the fictional business behind the RAG catalogue — see
README.md) is not.

**Failure modes:** the MCP server assumes the HTTP server is already
running at `PIPELINE_BASE_URL` — if it's not, every tool call fails with a
fetch error rather than a helpful message. `list_open_escalations` has no
pagination — fine at demo scale, would need it if the queue ever grew
large. No auth on the HTTP endpoints — acceptable for a local reference
implementation, would need addressing before any real deployment.

**How it was tested:** `tests/mcp.smoke.js` — a real end-to-end run using
the actual MCP SDK `Client` class over `StdioClientTransport`, spawning
the real `src/mcp/server.js` as a subprocess against the real running HTTP
server: listed tools, asked a grounded factual question, triggered a real
escalation via the webhook, listed it through the MCP tool, and resolved
it through the MCP tool — verified the resolution round-tripped correctly.
Also verified the plain CLI (`scripts/review-escalations.js`) against the
same running server, confirming both consumers genuinely share one queue.

**What you should be able to explain/demonstrate yourself:** why the
default answer for MCP is "no" on a single-consumer system, and be able to
give the single-consumer counter-example unprompted; the specific
second-consumer condition that changed the decision here; why the MCP
server is an HTTP client of the same service rather than sharing in-process
state; how to actually run the smoke test yourself, live.
