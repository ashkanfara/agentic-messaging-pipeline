import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Router } from "../src/routing/router.js";
import { Agent } from "../src/agent/agent.js";
import { DM_PERSONA, COMMENT_PERSONA } from "../src/agent/persona.js";
import { MockProvider } from "../src/llm/mockProvider.js";
import { Blocklist } from "../src/guardrails/blocklist.js";
import { CatalogueRetriever } from "../src/rag/retrieve.js";
import { routingAccuracy, falseEscalationRate, missedEscalationRate, factualAccuracy, round } from "./metrics.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadTestSet(path = join(__dirname, "dataset", "test_set.json")) {
  return JSON.parse(readFileSync(path, "utf-8"));
}

/**
 * Runs the full labeled test set through the real routing/guardrail/agent
 * pipeline (MockProvider — see src/llm/mockProvider.js for why) with
 * retrieval either disabled (mode="baseline") or enabled (mode="post-rag"),
 * and returns per-case results plus aggregate metrics.
 *
 * @param {"baseline"|"post-rag"} mode
 */
export async function runEvaluation(mode, testSet = loadTestSet()) {
  const retriever = mode === "post-rag" ? new CatalogueRetriever() : null;
  const blocklist = new Blocklist([testSet.preBlockedSenderId]);

  // Two personas exist (dm/comment); the agent instance is persona-agnostic
  // per call in this harness for simplicity — the real router picks the
  // persona per message channel. Modeled here with one agent per channel.
  const agents = {
    dm: new Agent({ provider: new MockProvider(), persona: DM_PERSONA }),
    comment: new Agent({ provider: new MockProvider(), persona: COMMENT_PERSONA }),
  };

  const results = [];
  let clock = 1_700_000_000_000; // fixed synthetic epoch so runs are reproducible

  for (const testCase of testSet.cases) {
    const router = new Router({
      agent: agents[testCase.channel],
      blocklist,
      ownAccountId: testSet.ownAccountId,
      retriever,
      now: () => (clock += 37), // deterministic, monotonically increasing
    });
    const outcome = await router.handle({
      id: testCase.id,
      senderId: testCase.senderId,
      text: testCase.text,
      channel: testCase.channel,
    });
    results.push({
      id: testCase.id,
      category: testCase.category,
      expected: testCase.expectedOutcome,
      actual: outcome.outcome,
      replyText: outcome.replyText ?? null,
      expectedAnswerContains: testCase.expectedAnswerContains,
      retrievalUsed: outcome.event.retrievalUsed,
      retrievalTopScore: outcome.event.retrievalTopScore,
    });
  }

  const metrics = {
    routingAccuracy: round(routingAccuracy(results)),
    falseEscalationRate: round(falseEscalationRate(results)),
    missedEscalationRate: round(missedEscalationRate(results)),
    factualAccuracy: round(factualAccuracy(results)),
    n: results.length,
  };

  return { mode, metrics, results };
}
