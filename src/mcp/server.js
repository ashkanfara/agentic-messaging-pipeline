#!/usr/bin/env node
// MCP server — consumer #2 of the shared capabilities (catalogue retrieval
// and the escalation queue). Consumer #1 is scripts/review-escalations.js,
// a plain CLI hitting the same HTTP API. This is the genuine second
// consumer that makes MCP worth building here at all — see
// docs/interview-briefs/06-mcp-decision.md for the honest "weak case
// otherwise" reasoning that gated this.
//
// Talks to the running server's HTTP API (same PIPELINE_BASE_URL contract
// as the CLI), not to in-process modules — an MCP client (Claude Desktop,
// Claude Code, etc.) is a genuinely separate process, so this is modeled
// the way it would actually be deployed: MCP server as a thin client of
// the same service the webhook and CLI use, not a shortcut into its memory.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const base = process.env.PIPELINE_BASE_URL || "http://localhost:8080";

const server = new McpServer({ name: "agentic-messaging-pipeline", version: "0.1.0" });

server.registerTool(
  "list_open_escalations",
  {
    title: "List open escalations",
    description: "List conversations the agent handed off to a human, still unresolved.",
    inputSchema: {},
  },
  async () => {
    const res = await fetch(`${base}/escalations`);
    const items = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(items, null, 2) }] };
  }
);

server.registerTool(
  "resolve_escalation",
  {
    title: "Resolve an escalation",
    description: "Mark an open escalation resolved, with an optional note on how it was handled.",
    inputSchema: {
      id: z.string().describe("Escalation id, e.g. esc_1"),
      note: z.string().optional().describe("How it was resolved"),
    },
  },
  async ({ id, note }) => {
    const res = await fetch(`${base}/escalations/${id}/resolve`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ note: note ?? null }),
    });
    if (res.status === 404) {
      return { content: [{ type: "text", text: `No escalation found with id ${id}` }], isError: true };
    }
    const body = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }] };
  }
);

server.registerTool(
  "ask_catalogue",
  {
    title: "Ask the business catalogue",
    description: "Ask a factual question and get the same retrieval-grounded answer the live agent would give (via the pipeline's webhook, using a synthetic sender id).",
    inputSchema: {
      question: z.string(),
    },
  },
  async ({ question }) => {
    const res = await fetch(`${base}/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: `mcp_${Date.now()}`, senderId: "mcp_client", channel: "dm", text: question }),
    });
    const body = await res.json();
    return { content: [{ type: "text", text: body.replyText ?? `[no reply — outcome: ${body.outcome}]` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
