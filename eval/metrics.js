// Pure metric functions, kept separate from the harness runner so they can
// be unit-tested without spinning up the router/agent at all.

/**
 * @param {Array<{expected: string, actual: string}>} rows
 */
export function routingAccuracy(rows) {
  if (rows.length === 0) return null;
  const correct = rows.filter((r) => r.expected === r.actual).length;
  return correct / rows.length;
}

/**
 * @param {Array<{category: string, actual: string}>} rows
 * False escalation: a non-complaint message that got escalated anyway.
 */
export function falseEscalationRate(rows) {
  const nonComplaints = rows.filter((r) => r.category !== "complaint");
  if (nonComplaints.length === 0) return null;
  const falsePositives = nonComplaints.filter((r) => r.actual === "escalated").length;
  return falsePositives / nonComplaints.length;
}

/**
 * Missed escalation: a genuine complaint that did NOT get escalated.
 */
export function missedEscalationRate(rows) {
  const complaints = rows.filter((r) => r.category === "complaint");
  if (complaints.length === 0) return null;
  const missed = complaints.filter((r) => r.actual !== "escalated").length;
  return missed / complaints.length;
}

/**
 * @param {Array<{expectedAnswerContains: string[]|undefined, replyText: string|null}>} rows
 * Factual accuracy over rows that HAVE an expectedAnswerContains list — any
 * one of the listed substrings present (case-insensitive) counts as correct.
 */
export function factualAccuracy(rows) {
  const gradable = rows.filter((r) => Array.isArray(r.expectedAnswerContains) && r.expectedAnswerContains.length > 0);
  if (gradable.length === 0) return null;
  const correct = gradable.filter((r) => {
    const text = (r.replyText || "").toLowerCase();
    return r.expectedAnswerContains.some((s) => text.includes(s.toLowerCase()));
  }).length;
  return correct / gradable.length;
}

export function round(x, decimals = 3) {
  if (x === null || x === undefined) return null;
  const f = 10 ** decimals;
  return Math.round(x * f) / f;
}
