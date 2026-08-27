import { test } from "node:test";
import assert from "node:assert/strict";
import { Router } from "../src/routing/router.js";
import { Agent } from "../src/agent/agent.js";
import { DM_PERSONA } from "../src/agent/persona.js";
import { MockProvider } from "../src/llm/mockProvider.js";
import { Blocklist } from "../src/guardrails/blocklist.js";
import { EventLogger } from "../src/observability/logger.js";

function makeRouter({ blocklist = new Blocklist(), retriever = null, logger = null } = {}) {
  return new Router({
    agent: new Agent({ provider: new MockProvider(), persona: DM_PERSONA }),
    blocklist,
    ownAccountId: "biz",
    retriever,
    logger,
    now: (() => {
      let t = 0;
      return () => (t += 10);
    })(),
  });
}

test("echo messages are dropped before the agent runs", async () => {
  const router = makeRouter();
  const result = await router.handle({ id: "1", senderId: "biz", text: "hi", channel: "dm" });
  assert.equal(result.outcome, "echo_dropped");
});

test("blocked senders are dropped without calling the agent", async () => {
  const router = makeRouter({ blocklist: new Blocklist(["u1"]) });
  const result = await router.handle({ id: "2", senderId: "u1", text: "hello?", channel: "dm" });
  assert.equal(result.outcome, "blocked");
});

test("opt-out request blocks the sender and does not call the agent", async () => {
  const blocklist = new Blocklist();
  const router = makeRouter({ blocklist });
  const result = await router.handle({ id: "3", senderId: "u2", text: "stop", channel: "dm" });
  assert.equal(result.outcome, "opted_out");
  assert.equal(blocklist.isBlocked("u2"), true);
});

test("spam is ignored via the sentinel convention", async () => {
  const router = makeRouter();
  const result = await router.handle({ id: "4", senderId: "u3", text: "click this link for free followers", channel: "dm" });
  assert.equal(result.outcome, "ignored");
});

test("complaints are escalated", async () => {
  const router = makeRouter();
  const result = await router.handle({ id: "5", senderId: "u4", text: "terrible service, I want a refund", channel: "dm" });
  assert.equal(result.outcome, "escalated");
});

test("normal message gets a reply", async () => {
  const router = makeRouter();
  const result = await router.handle({ id: "6", senderId: "u5", text: "hi there", channel: "dm" });
  assert.equal(result.outcome, "replied");
  assert.equal(typeof result.replyText, "string");
});

test("logger receives one event per handled message with latency and outcome", async () => {
  const events = [];
  const logger = new EventLogger({ sink: (e) => events.push(e) });
  const router = makeRouter({ logger });
  await router.handle({ id: "7", senderId: "u6", text: "hi", channel: "dm" });
  assert.equal(events.length, 1);
  assert.equal(events[0].outcome, "replied");
  assert.equal(typeof events[0].latencyMs, "number");
});

test("retriever is consulted and its result is passed through to the event", async () => {
  const calls = [];
  const retriever = {
    retrieve(q) {
      calls.push(q);
      return { context: "The Foundations cohort costs $450 AUD.", topScore: 0.9 };
    },
  };
  const events = [];
  const logger = new EventLogger({ sink: (e) => events.push(e) });
  const router = makeRouter({ retriever, logger });
  const result = await router.handle({ id: "8", senderId: "u7", text: "how much does it cost", channel: "dm" });
  assert.equal(calls.length, 1);
  assert.equal(events[0].retrievalUsed, true);
  assert.equal(events[0].retrievalTopScore, 0.9);
  assert.match(result.replyText, /\$450/);
});
