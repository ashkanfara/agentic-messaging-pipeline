import express from "express";
import { Router } from "../routing/router.js";
import { Agent } from "../agent/agent.js";
import { DM_PERSONA, COMMENT_PERSONA } from "../agent/persona.js";
import { getProvider } from "../llm/provider.js";
import { Blocklist } from "../guardrails/blocklist.js";
import { CatalogueRetriever } from "../rag/retrieve.js";
import { EventLogger } from "../observability/logger.js";
import { EscalationStore } from "../escalation/store.js";

/**
 * This is a REFERENCE server exposing a synthetic /webhook contract — it is
 * not, and does not attempt to replicate, Meta's actual Instagram webhook
 * payload shape, signature verification, or verify-token handshake. Wiring
 * this to a real Instagram Business account is explicitly out of scope for
 * this sanitized repo; see README.md.
 */
export async function buildApp({ env = process.env } = {}) {
  const provider = await getProvider(env);
  const enableRag = (env.ENABLE_RAG || "true").toLowerCase() !== "false";
  const retriever = enableRag ? new CatalogueRetriever() : null;
  const logger = new EventLogger({ verbose: (env.LOG_VERBOSE || "false").toLowerCase() === "true" });
  const blocklist = new Blocklist();
  const escalationStore = new EscalationStore();
  const ownAccountId = env.OWN_ACCOUNT_ID || "biz_account";

  const agents = {
    dm: new Agent({ provider, persona: DM_PERSONA }),
    comment: new Agent({ provider, persona: COMMENT_PERSONA }),
  };

  const app = express();
  app.use(express.json());

  app.get("/healthz", (_req, res) => res.json({ status: "ok" }));

  app.get("/metrics", (_req, res) => res.json(logger.summary()));

  app.post("/webhook", async (req, res) => {
    const { id, senderId, text, channel } = req.body || {};
    if (!id || !senderId || !text || !channel) {
      return res.status(400).json({ error: "expected {id, senderId, text, channel}" });
    }
    if (!["dm", "comment"].includes(channel)) {
      return res.status(400).json({ error: 'channel must be "dm" or "comment"' });
    }
    const router = new Router({ agent: agents[channel], blocklist, ownAccountId, retriever, logger, escalationStore });
    const result = await router.handle({ id, senderId, text, channel });
    res.json({ outcome: result.outcome, replyText: result.replyText ?? null });
  });

  // Human-escalation review surface — also what src/mcp/server.js reads
  // from, giving this store a genuine second consumer beyond this HTTP API.
  app.get("/escalations", (_req, res) => res.json(escalationStore.listOpen()));
  app.post("/escalations/:id/resolve", (req, res) => {
    const ok = escalationStore.resolve(req.params.id, req.body?.note ?? null);
    if (!ok) return res.status(404).json({ error: "not found" });
    res.json(escalationStore.get(req.params.id));
  });

  return { app, logger, escalationStore };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { app } = await buildApp();
  const port = process.env.PORT || 8080;
  app.listen(port, () => console.log(`agentic-messaging-pipeline reference server listening on :${port}`));
}
