import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const baselinePath = join(__dirname, "results", "baseline_results.json");
const postRagPath = join(__dirname, "results", "post_rag_results.json");

if (!existsSync(baselinePath) || !existsSync(postRagPath)) {
  console.error("Run both `npm run eval:baseline` and `npm run eval:post-rag` first.");
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf-8"));
const postRag = JSON.parse(readFileSync(postRagPath, "utf-8"));

function delta(a, b) {
  if (a === null || b === null) return null;
  return Math.round((b - a) * 1000) / 1000;
}

const rows = [
  ["routingAccuracy", baseline.metrics.routingAccuracy, postRag.metrics.routingAccuracy],
  ["falseEscalationRate", baseline.metrics.falseEscalationRate, postRag.metrics.falseEscalationRate],
  ["missedEscalationRate", baseline.metrics.missedEscalationRate, postRag.metrics.missedEscalationRate],
  ["factualAccuracy", baseline.metrics.factualAccuracy, postRag.metrics.factualAccuracy],
];

let md = `# Baseline vs. post-RAG evaluation — real measured results\n\n`;
md += `Same labeled test set (\`eval/dataset/test_set.json\`, n=${baseline.metrics.n}), run twice against the identical routing/guardrail pipeline — retrieval disabled for baseline, enabled for post-RAG. MockProvider was used both times (see \`src/llm/mockProvider.js\` for why); these are not live-Claude numbers.\n\n`;
md += `| Metric | Baseline (no RAG) | Post-RAG | Delta |\n|---|---|---|---|\n`;
for (const [name, a, b] of rows) {
  md += `| ${name} | ${a ?? "n/a"} | ${b ?? "n/a"} | ${delta(a, b) ?? "n/a"} |\n`;
}

md += `\n## Interpretation\n\n`;
const factDelta = delta(baseline.metrics.factualAccuracy, postRag.metrics.factualAccuracy);
if (factDelta === null) {
  md += `- Factual accuracy could not be compared (no gradable cases in one of the runs).\n`;
} else if (factDelta > 0) {
  md += `- Retrieval **improved** factual accuracy by ${factDelta} (${baseline.metrics.factualAccuracy} → ${postRag.metrics.factualAccuracy}) on this test set. This is the honest, measured effect of RAG on this system, not an assumed one.\n`;
} else if (factDelta < 0) {
  md += `- Retrieval **did not improve** factual accuracy on this test set (${baseline.metrics.factualAccuracy} → ${postRag.metrics.factualAccuracy}). This is reported as-is; see the per-case results below for which cases regressed before concluding RAG isn't warranted, but the numbers are not being framed as a success.\n`;
} else {
  md += `- Retrieval made **no measured difference** to factual accuracy on this test set (${baseline.metrics.factualAccuracy} unchanged). Reported honestly rather than implying a benefit that wasn't observed.\n`;
}

const otherMetricsMoved = rows
  .filter(([name]) => name !== "factualAccuracy")
  .some(([, a, b]) => delta(a, b) !== 0 && delta(a, b) !== null);
md += otherMetricsMoved
  ? `- Note: routing/escalation metrics also moved between runs — check whether that's a genuine side effect of retrieval (e.g. context changing agent behavior on non-factual messages) or noise, before drawing conclusions.\n`
  : `- Routing accuracy and escalation rates were unaffected by enabling retrieval, as expected — the retrieval layer only injects context for the agent call and doesn't touch the deterministic guardrail paths (echo/blocklist/opt-out) or complaint detection.\n`;

md += `\n## Per-case factual results\n\n| Case | Category | Baseline reply | Post-RAG reply | Baseline correct? | Post-RAG correct? |\n|---|---|---|---|---|---|\n`;
const baselineById = Object.fromEntries(baseline.results.map((r) => [r.id, r]));
const postRagById = Object.fromEntries(postRag.results.map((r) => [r.id, r]));
for (const id of Object.keys(baselineById)) {
  const b = baselineById[id];
  const p = postRagById[id];
  if (!Array.isArray(b.expectedAnswerContains)) continue;
  const bCorrect = b.expectedAnswerContains.some((s) => (b.replyText || "").toLowerCase().includes(s.toLowerCase()));
  const pCorrect = b.expectedAnswerContains.some((s) => (p.replyText || "").toLowerCase().includes(s.toLowerCase()));
  md += `| ${id} | ${b.category} | ${JSON.stringify(b.replyText)} | ${JSON.stringify(p.replyText)} | ${bCorrect ? "✅" : "❌"} | ${pCorrect ? "✅" : "❌"} |\n`;
}

writeFileSync(join(__dirname, "results", "comparison.md"), md);
console.log(md);
