import { test } from "node:test";
import assert from "node:assert/strict";
import { Router } from "../src/routing/router.js";
import { Blocklist } from "../src/guardrails/blocklist.js";
import { EventLogger } from "../src/observability/logger.js";

// The agent/provider call is the one step in the pipeline that can genuinely
// fail at runtime (network error, malformed provider response, etc.) — this
// was previously the one branch of router.js with zero test coverage.
test("Router reports an 'error' outcome, with type/message, when the agent throws", async () => {
  const events = [];
  const logger = new EventLogger({ sink: (e) => events.push(e) });
  const failingAgent = {
    respond: async () => {
      throw new TypeError("provider unreachable");
    },
  };
  const router = new Router({
    agent: failingAgent,
    blocklist: new Blocklist(),
    ownAccountId: "biz",
    logger,
    now: () => 1,
  });

  const result = await router.handle({ id: "1", senderId: "u1", text: "hi", channel: "dm" });

  assert.equal(result.outcome, "error");
  assert.equal(result.errorType, "TypeError");
  assert.equal(result.errorMessage, "provider unreachable");
  assert.equal(events.length, 1);
  assert.equal(events[0].outcome, "error");
  assert.equal(events[0].errorType, "TypeError");
});

test("a thrown non-Error value still produces a safe 'error' outcome", async () => {
  const failingAgent = { respond: async () => { throw "just a string"; } };
  const router = new Router({
    agent: failingAgent,
    blocklist: new Blocklist(),
    ownAccountId: "biz",
    now: () => 1,
  });
  const result = await router.handle({ id: "2", senderId: "u2", text: "hi", channel: "dm" });
  assert.equal(result.outcome, "error");
  assert.equal(result.errorType, "UnknownError");
  assert.equal(result.errorMessage, "just a string");
});
