import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { runEvaluation } from "./harness.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const arg = process.argv.find((a) => a.startsWith("--mode="));
const mode = arg ? arg.split("=")[1] : "baseline";
if (!["baseline", "post-rag"].includes(mode)) {
  console.error('Usage: node eval/run.js --mode=baseline|post-rag');
  process.exit(1);
}

const report = await runEvaluation(mode);
const outPath = join(__dirname, "results", `${mode.replace("-", "_")}_results.json`);
writeFileSync(outPath, JSON.stringify(report, null, 2));

console.log(`[${mode}] n=${report.metrics.n}`);
console.log(JSON.stringify(report.metrics, null, 2));
console.log(`written to ${outPath}`);
