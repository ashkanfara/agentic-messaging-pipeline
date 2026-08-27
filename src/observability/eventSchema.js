// Canonical shape for one processed-message event. Deliberately flat and
// small — see docs/interview-briefs/04-observability.md for why a full
// tracing/metrics stack (OpenTelemetry, Prometheus, etc.) was rejected as
// disproportionate for this system's actual traffic and team size.

/**
 * @typedef {Object} MessageEvent
 * @property {string} messageId
 * @property {string} channel        - "dm" | "comment"
 * @property {string} outcome        - "blocked" | "opted_out" | "echo_dropped" | "ignored" | "liked" | "escalated" | "replied" | "error"
 * @property {string|null} routingDecision - which guardrail/path handled it
 * @property {boolean} retrievalUsed
 * @property {number|null} retrievalTopScore
 * @property {number} latencyMs
 * @property {string|null} errorType
 * @property {string|null} errorMessage
 * @property {number} timestamp      - epoch ms, injected by the caller (never Date.now() inside library code, so it stays testable)
 */

export function createEvent(fields) {
  return {
    messageId: fields.messageId ?? null,
    channel: fields.channel ?? null,
    outcome: fields.outcome,
    routingDecision: fields.routingDecision ?? null,
    retrievalUsed: Boolean(fields.retrievalUsed),
    retrievalTopScore: fields.retrievalTopScore ?? null,
    latencyMs: fields.latencyMs ?? null,
    errorType: fields.errorType ?? null,
    errorMessage: fields.errorMessage ?? null,
    timestamp: fields.timestamp,
  };
}
