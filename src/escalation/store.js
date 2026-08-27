// Human-escalation queue.
//
// This closes a real gap: without it, the router's "escalated" outcome was
// just a log line — nothing actually surfaced the conversation for a human
// to act on. This in-memory store (swap for a real DB/queue in production)
// is what a human reviewer, or the MCP tool in src/mcp/server.js, actually
// reads from.

export class EscalationStore {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
    this._items = new Map();
    this._nextId = 1;
  }

  /**
   * @param {{messageId: string, channel: string, senderId: string, reason: string}} entry
   * @returns {string} escalation id
   */
  record(entry) {
    const id = `esc_${this._nextId++}`;
    this._items.set(id, {
      id,
      ...entry,
      status: "open",
      createdAt: this.now(),
      resolvedAt: null,
      resolutionNote: null,
    });
    return id;
  }

  listOpen() {
    return [...this._items.values()].filter((e) => e.status === "open");
  }

  get(id) {
    return this._items.get(id) ?? null;
  }

  resolve(id, note = null) {
    const item = this._items.get(id);
    if (!item) return false;
    item.status = "resolved";
    item.resolvedAt = this.now();
    item.resolutionNote = note;
    return true;
  }

  size() {
    return this._items.size;
  }
}
