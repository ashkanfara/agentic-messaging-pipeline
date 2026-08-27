// Deterministic opt-out / blocklist guardrail.
//
// Why this exists at all: an LLM agent should never be the thing standing
// between a user and their legal right to stop being messaged. Opt-out is
// modeled as a plain, testable, non-LLM rule that runs BEFORE the agent is
// invoked, so it can never be "argued out of" by a prompt.

const OPT_OUT_PHRASES = [
  "stop",
  "unsubscribe",
  "opt out",
  "opt-out",
  "remove me",
  "do not contact",
  "don't contact me",
  "leave me alone",
];

/**
 * @param {string} text - raw inbound message text
 * @returns {boolean} true if this message itself is an opt-out request
 */
export function isOptOutRequest(text) {
  if (!text) return false;
  const normalized = text.trim().toLowerCase();
  return OPT_OUT_PHRASES.some((phrase) => normalized.includes(phrase));
}

/**
 * In-memory blocklist store. The real system persists this to a database;
 * this reference implementation uses a Set to keep the example runnable
 * without external infrastructure. The interface (has/add/remove) is what
 * matters for the swap-in.
 */
export class Blocklist {
  constructor(initialIds = []) {
    this._ids = new Set(initialIds);
  }

  isBlocked(userId) {
    return this._ids.has(userId);
  }

  block(userId) {
    this._ids.add(userId);
  }

  unblock(userId) {
    this._ids.delete(userId);
  }

  size() {
    return this._ids.size;
  }
}
