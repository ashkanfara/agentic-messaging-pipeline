// DESIGNED, NOT DEPLOYED.
//
// This module is the async ingest/batch-reply redesign referenced
// throughout the docs. It exists as tested code you can point to, but it is
// NOT wired into src/routing/router.js or src/server/index.js, and no
// claim in this repo should ever imply it is running in any live path.
// State that distinction explicitly if this comes up in an interview.
//
// WHY IT WAS DESIGNED: the proven baseline (router.js) replies to each
// inbound message immediately and independently. Two real failure modes
// showed up operating that baseline: (1) a user who sends several messages
// in quick succession gets several separate replies instead of one
// coherent one, and (2) there's no per-user de-duplication of which
// informational link/answer has already been sent, so the same one can be
// repeated. This module buffers inbound messages per user for a short
// window, then flushes them as a single batch for the agent to answer
// once, and tracks which "topics" have already been answered to avoid
// repeats.
//
// WHY IT WASN'T DEPLOYED: doing so safely needs a durable queue (this
// in-memory Map does not survive a process restart) and a decision about
// acceptable reply latency (batching trades immediacy for coherence) that
// wasn't worth making without real traffic volume to justify it — the
// system genuinely serves a handful of real conversations today.

export class BufferQueue {
  /**
   * @param {{windowMs: number, now?: () => number}} opts
   */
  constructor({ windowMs = 8000, now = () => Date.now() } = {}) {
    this.windowMs = windowMs;
    this.now = now;
    this._buffers = new Map(); // userId -> { messages: [], firstSeenAt: number }
    this._sentTopics = new Map(); // userId -> Set<string>
  }

  /**
   * @returns {boolean} true if this message was buffered and NOT ready to flush yet
   */
  push(userId, message) {
    const existing = this._buffers.get(userId);
    if (!existing) {
      this._buffers.set(userId, { messages: [message], firstSeenAt: this.now() });
      return true;
    }
    existing.messages.push(message);
    return true;
  }

  /**
   * @returns {Array<{userId: string, messages: object[]}>} all buffers whose
   *   window has elapsed and are ready to be answered as one batch
   */
  drainReady() {
    const now = this.now();
    const ready = [];
    for (const [userId, buf] of this._buffers.entries()) {
      if (now - buf.firstSeenAt >= this.windowMs) {
        ready.push({ userId, messages: buf.messages });
        this._buffers.delete(userId);
      }
    }
    return ready;
  }

  hasSentTopic(userId, topic) {
    return this._sentTopics.get(userId)?.has(topic) ?? false;
  }

  markTopicSent(userId, topic) {
    if (!this._sentTopics.has(userId)) this._sentTopics.set(userId, new Set());
    this._sentTopics.get(userId).add(topic);
  }

  pendingUserCount() {
    return this._buffers.size;
  }
}
