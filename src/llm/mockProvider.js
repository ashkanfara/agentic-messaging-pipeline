// Deterministic stand-in for a real LLM call.
//
// WHY THIS EXISTS (be honest about this in interviews): a portfolio that
// only works when a paid API key is present isn't independently testable,
// isn't safe to run in CI without secrets, and isn't reproducible. This
// mock is NOT a claim that it behaves like Claude — it's a fixed,
// rule-based simulation used so routing/guardrail/RAG-wiring logic can be
// tested deterministically. Real Claude behavior (src/llm/anthropicProvider.js)
// is the actual production path and will differ, sometimes substantially,
// from these canned outputs. The evaluation harness results in this repo
// describe THIS system as tested (mock provider), not a live-Claude result.

import { SENTINELS } from "../guardrails/sentinels.js";
import { tokenize } from "../rag/textNormalize.js";

const SPAM_MARKERS = ["free followers", "click this link", "crypto", "make money fast", "dm me for promo"];
// Deliberately phrase-level rather than single-word ("refund" alone is too
// broad — it also matches a neutral "what's your refund policy" factual
// question, which a real Claude call would distinguish easily by intent
// but this keyword mock cannot without becoming a second, harder problem).
const COMPLAINT_MARKERS = [
  "i want a refund", "want my money back", "give me a refund", "demand a refund",
  "cancel my", "this is unacceptable", "terrible service", "speak to a human", "speak to someone",
];
const COMPLIMENT_ONLY_MARKERS = ["love this", "so good", "amazing content", "great post"];

// Very small factual-question detector for the catalogue domain used in
// this reference implementation (a fictional cohort-based online course
// business — see src/rag/catalogue/).
const FACTUAL_MARKERS = ["price", "cost", "how much", "when does", "start date", "refund policy", "class time", "schedule", "do you offer", "is there a"];

export class MockProvider {
  async complete({ systemPrompt, userMessage, context }) {
    const text = (userMessage || "").toLowerCase();

    if (SPAM_MARKERS.some((m) => text.includes(m))) {
      return SENTINELS.IGNORE;
    }
    if (COMPLAINT_MARKERS.some((m) => text.includes(m))) {
      return SENTINELS.ESCALATE;
    }
    if (COMPLIMENT_ONLY_MARKERS.some((m) => text.includes(m)) && text.split(" ").length <= 6) {
      return SENTINELS.LIKE;
    }

    const isFactual = FACTUAL_MARKERS.some((m) => text.includes(m));
    if (isFactual) {
      if (context && context.trim().length > 0) {
        // Grounded path: extract the most relevant line from the retrieved
        // context rather than free-generating, so the mock's "correctness"
        // is a direct, checkable function of retrieval quality.
        const bestLine = pickMostRelevantLine(context, text);
        return bestLine
          ? `Thanks for asking! ${bestLine}`
          : "Thanks for asking — I don't have that on file, let me check and get back to you.";
      }
      // Ungrounded path: no retrieved context. A real ungrounded LLM would
      // either hedge or guess. Modeled here as a generic, non-specific
      // answer that will NOT match graded factual expectations — this is
      // the honest baseline the RAG stage is measured against.
      return "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help.";
    }

    // Generic greeting / small talk path.
    return "Hey! Thanks for reaching out — how can I help?";
  }
}

function pickMostRelevantLine(context, queryText) {
  const queryWords = new Set(tokenize(queryText));
  const lines = context.split("\n").map((l) => l.trim()).filter(Boolean);
  let best = null;
  let bestScore = 0;
  for (const line of lines) {
    const lineWords = tokenize(line);
    const score = lineWords.reduce((acc, w) => acc + (queryWords.has(w) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = line;
    }
  }
  return best;
}
