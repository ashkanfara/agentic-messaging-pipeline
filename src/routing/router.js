import { isOptOutRequest } from "../guardrails/blocklist.js";
import { isEcho } from "../guardrails/echoFilter.js";
import { createEvent } from "../observability/eventSchema.js";

/**
 * The single entry point every inbound message passes through. Order
 * matters and is intentional: cheap, deterministic, un-arguable checks run
 * before the LLM is ever invoked, both for cost (skip the API call
 * entirely when possible) and for safety (opt-out and echo-suppression
 * must never depend on the model "deciding" correctly).
 */
export class Router {
  /**
   * @param {{agent: import("../agent/agent.js").Agent, blocklist: import("../guardrails/blocklist.js").Blocklist,
   *   ownAccountId: string, retriever?: {retrieve: (q: string) => {context: string, topScore: number}|null},
   *   logger?: import("../observability/logger.js").EventLogger, now?: () => number}} deps
   */
  constructor({ agent, blocklist, ownAccountId, retriever = null, logger = null, escalationStore = null, now = () => Date.now() }) {
    this.agent = agent;
    this.blocklist = blocklist;
    this.ownAccountId = ownAccountId;
    this.retriever = retriever;
    this.logger = logger;
    this.escalationStore = escalationStore;
    this.now = now;
  }

  /**
   * @param {{id: string, senderId: string, text: string, channel: "dm"|"comment"}} message
   */
  async handle(message) {
    const start = this.now();
    const finish = (outcome, extra = {}) => {
      const event = createEvent({
        messageId: message.id,
        channel: message.channel,
        outcome,
        latencyMs: this.now() - start,
        timestamp: start,
        ...extra,
      });
      this.logger?.log(event);
      return { outcome, ...extra, event };
    };

    if (isEcho(message, this.ownAccountId)) {
      return finish("echo_dropped", { routingDecision: "echo_filter" });
    }

    if (this.blocklist.isBlocked(message.senderId)) {
      return finish("blocked", { routingDecision: "blocklist" });
    }

    if (isOptOutRequest(message.text)) {
      this.blocklist.block(message.senderId);
      return finish("opted_out", { routingDecision: "opt_out_detected", replyText: "You won't hear from us again." });
    }

    let retrievedContext;
    let retrievalUsed = false;
    let retrievalTopScore = null;
    if (this.retriever) {
      const result = this.retriever.retrieve(message.text);
      if (result) {
        retrievedContext = result.context;
        retrievalUsed = true;
        retrievalTopScore = result.topScore;
      }
    }

    try {
      const decision = await this.agent.respond(message.text, retrievedContext);
      const commonExtra = { routingDecision: "agent", retrievalUsed, retrievalTopScore };

      if (decision.type === "ignore") return finish("ignored", commonExtra);
      if (decision.type === "like") return finish("liked", commonExtra);
      if (decision.type === "escalate") {
        const escalationId = this.escalationStore?.record({
          messageId: message.id,
          channel: message.channel,
          senderId: message.senderId,
          reason: "agent_sentinel",
        }) ?? null;
        return finish("escalated", { ...commonExtra, escalationId });
      }
      return finish("replied", { ...commonExtra, replyText: decision.text });
    } catch (err) {
      return finish("error", {
        routingDecision: "agent",
        errorType: err?.name ?? "UnknownError",
        errorMessage: err?.message ?? String(err),
      });
    }
  }
}
