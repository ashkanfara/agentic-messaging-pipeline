import { test } from "node:test";
import assert from "node:assert/strict";
import { EscalationStore } from "../src/escalation/store.js";
import { Router } from "../src/routing/router.js";
import { Agent } from "../src/agent/agent.js";
import { DM_PERSONA } from "../src/agent/persona.js";
import { MockProvider } from "../src/llm/mockProvider.js";
import { Blocklist } from "../src/guardrails/blocklist.js";

test("EscalationStore records, lists open, and resolves", () => {
  const store = new EscalationStore({ now: () => 1000 });
  const id = store.record({ messageId: "m1", channel: "dm", senderId: "u1", reason: "test" });
  assert.equal(store.listOpen().length, 1);
  assert.equal(store.get(id).status, "open");
  const resolved = store.resolve(id, "handled by Ash");
  assert.equal(resolved, true);
  assert.equal(store.listOpen().length, 0);
  assert.equal(store.get(id).status, "resolved");
  assert.equal(store.get(id).resolutionNote, "handled by Ash");
});

test("resolving an unknown id returns false", () => {
  const store = new EscalationStore();
  assert.equal(store.resolve("esc_999"), false);
});

test("Router records an escalation in the store when the agent escalates", async () => {
  const escalationStore = new EscalationStore({ now: () => 500 });
  const router = new Router({
    agent: new Agent({ provider: new MockProvider(), persona: DM_PERSONA }),
    blocklist: new Blocklist(),
    ownAccountId: "biz",
    escalationStore,
    now: () => 1,
  });
  const result = await router.handle({ id: "m1", senderId: "u1", text: "terrible service, I want a refund", channel: "dm" });
  assert.equal(result.outcome, "escalated");
  assert.equal(escalationStore.listOpen().length, 1);
  assert.equal(escalationStore.listOpen()[0].messageId, "m1");
});
