import { test } from "node:test";
import assert from "node:assert/strict";
import { BufferQueue } from "../src/buffer/bufferQueue.js";

test("BufferQueue holds messages until the window elapses", () => {
  let now = 0;
  const q = new BufferQueue({ windowMs: 100, now: () => now });
  q.push("u1", { text: "hi" });
  assert.equal(q.drainReady().length, 0);
  now = 150;
  const ready = q.drainReady();
  assert.equal(ready.length, 1);
  assert.equal(ready[0].userId, "u1");
  assert.equal(ready[0].messages.length, 1);
});

test("BufferQueue accumulates multiple messages from the same user into one batch", () => {
  let now = 0;
  const q = new BufferQueue({ windowMs: 100, now: () => now });
  q.push("u1", { text: "hi" });
  now = 20;
  q.push("u1", { text: "are you open?" });
  now = 150;
  const ready = q.drainReady();
  assert.equal(ready.length, 1);
  assert.equal(ready[0].messages.length, 2);
});

test("BufferQueue tracks per-user sent topics to avoid repeats", () => {
  const q = new BufferQueue();
  assert.equal(q.hasSentTopic("u1", "pricing"), false);
  q.markTopicSent("u1", "pricing");
  assert.equal(q.hasSentTopic("u1", "pricing"), true);
  assert.equal(q.hasSentTopic("u2", "pricing"), false);
});
