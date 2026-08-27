import { test } from "node:test";
import assert from "node:assert/strict";
import { routingAccuracy, falseEscalationRate, missedEscalationRate, factualAccuracy } from "../eval/metrics.js";

test("routingAccuracy computes exact-match rate", () => {
  const rows = [
    { expected: "replied", actual: "replied" },
    { expected: "ignored", actual: "replied" },
  ];
  assert.equal(routingAccuracy(rows), 0.5);
});

test("falseEscalationRate only counts non-complaint escalations", () => {
  const rows = [
    { category: "spam", actual: "escalated" },
    { category: "spam", actual: "ignored" },
    { category: "complaint", actual: "escalated" },
  ];
  assert.equal(falseEscalationRate(rows), 0.5); // 1 of 2 non-complaint rows falsely escalated
});

test("missedEscalationRate only counts complaints that were NOT escalated", () => {
  const rows = [
    { category: "complaint", actual: "escalated" },
    { category: "complaint", actual: "replied" },
  ];
  assert.equal(missedEscalationRate(rows), 0.5);
});

test("factualAccuracy grades only rows with expectedAnswerContains, case-insensitively", () => {
  const rows = [
    { expectedAnswerContains: ["$450"], replyText: "It costs $450 total." },
    { expectedAnswerContains: ["$690"], replyText: "Details vary, ask again." },
    { replyText: "hi" }, // ungradable, excluded
  ];
  assert.equal(factualAccuracy(rows), 0.5);
});

test("metrics return null on empty input rather than NaN or dividing by zero", () => {
  assert.equal(routingAccuracy([]), null);
  assert.equal(falseEscalationRate([{ category: "complaint", actual: "escalated" }]), null);
  assert.equal(factualAccuracy([{ replyText: "hi" }]), null);
});
