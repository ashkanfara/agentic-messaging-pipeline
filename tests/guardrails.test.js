import { test } from "node:test";
import assert from "node:assert/strict";
import { isOptOutRequest, Blocklist } from "../src/guardrails/blocklist.js";
import { isEcho } from "../src/guardrails/echoFilter.js";
import { interpretAgentOutput, SENTINELS } from "../src/guardrails/sentinels.js";

test("isOptOutRequest matches common phrasings", () => {
  assert.equal(isOptOutRequest("please STOP messaging me"), true);
  assert.equal(isOptOutRequest("unsubscribe"), true);
  assert.equal(isOptOutRequest("hi there"), false);
  assert.equal(isOptOutRequest(""), false);
});

test("Blocklist add/has/remove", () => {
  const bl = new Blocklist(["u1"]);
  assert.equal(bl.isBlocked("u1"), true);
  assert.equal(bl.isBlocked("u2"), false);
  bl.block("u2");
  assert.equal(bl.isBlocked("u2"), true);
  bl.unblock("u1");
  assert.equal(bl.isBlocked("u1"), false);
  assert.equal(bl.size(), 1);
});

test("isEcho detects the account's own messages", () => {
  assert.equal(isEcho({ senderId: "biz" }, "biz"), true);
  assert.equal(isEcho({ senderId: "user_1" }, "biz"), false);
  assert.equal(isEcho(null, "biz"), false);
});

test("interpretAgentOutput recognizes all sentinels and falls through to reply", () => {
  assert.deepEqual(interpretAgentOutput(SENTINELS.IGNORE), { type: "ignore", text: null });
  assert.deepEqual(interpretAgentOutput(SENTINELS.LIKE), { type: "like", text: null });
  assert.deepEqual(interpretAgentOutput(SENTINELS.ESCALATE), { type: "escalate", text: null });
  assert.deepEqual(interpretAgentOutput("Hi, thanks!"), { type: "reply", text: "Hi, thanks!" });
});
