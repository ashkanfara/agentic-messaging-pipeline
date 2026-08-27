// Sentinel-token convention.
//
// The agent's system prompt instructs it to emit one of these exact tokens,
// alone, instead of a natural-language reply, when it decides a message
// should NOT get an automated response. This is the seam between "the LLM
// makes a judgment call" and "the deterministic layer enforces it" — the
// agent decides, but a plain string-equality check (not another LLM call)
// is what actually gates the send.
//
// [IGNORE] -> do not reply and do not react (e.g. spam, irrelevant noise,
//             or a message the agent has no safe way to answer).
// [LIKE]   -> react with a like instead of a text reply (e.g. a simple
//             acknowledgement, a compliment with nothing to respond to).
// [ESCALATE] -> hand off to a human. Used for anything the deterministic
//             rules or the agent itself flags as outside safe automation
//             (complaints, sensitive topics, explicit requests for a human,
//             anything the agent is not confident about).

export const SENTINELS = Object.freeze({
  IGNORE: "[IGNORE]",
  LIKE: "[LIKE]",
  ESCALATE: "[ESCALATE]",
});

/**
 * @param {string} agentOutput - raw text returned by the LLM
 * @returns {{type: "ignore"|"like"|"escalate"|"reply", text: string|null}}
 */
export function interpretAgentOutput(agentOutput) {
  const trimmed = (agentOutput || "").trim();
  if (trimmed === SENTINELS.IGNORE) return { type: "ignore", text: null };
  if (trimmed === SENTINELS.LIKE) return { type: "like", text: null };
  if (trimmed === SENTINELS.ESCALATE) return { type: "escalate", text: null };
  return { type: "reply", text: trimmed };
}
