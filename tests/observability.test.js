import { test } from "node:test";
import assert from "node:assert/strict";
import { EventLogger } from "../src/observability/logger.js";
import { createEvent } from "../src/observability/eventSchema.js";

test("EventLogger.summary aggregates outcomes, latency, and error rate", () => {
  const logger = new EventLogger({ sink: () => {} });
  logger.log(createEvent({ outcome: "replied", latencyMs: 10, timestamp: 1 }));
  logger.log(createEvent({ outcome: "replied", latencyMs: 20, timestamp: 2 }));
  logger.log(createEvent({ outcome: "error", latencyMs: 5, timestamp: 3, errorType: "TypeError" }));

  const summary = logger.summary();
  assert.equal(summary.total, 3);
  assert.equal(summary.byOutcome.replied, 2);
  assert.equal(summary.byOutcome.error, 1);
  assert.equal(summary.avgLatencyMs, 12); // (10+20+5)/3 = 11.67 -> rounds to 12
  assert.equal(summary.errorRate, 1 / 3);
});

test("EventLogger strips debug fields unless verbose is set", () => {
  const captured = [];
  const quiet = new EventLogger({ sink: (e) => captured.push(e) });
  quiet.log({ outcome: "replied", timestamp: 1, _debugMessageText: "real user text" });
  assert.equal(captured[0]._debugMessageText, undefined);

  const verboseCaptured = [];
  const verbose = new EventLogger({ sink: (e) => verboseCaptured.push(e), verbose: true });
  verbose.log({ outcome: "replied", timestamp: 1, _debugMessageText: "real user text" });
  assert.equal(verboseCaptured[0]._debugMessageText, "real user text");
});
