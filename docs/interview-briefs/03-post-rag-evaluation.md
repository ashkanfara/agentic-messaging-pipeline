# Interview brief: before/after re-evaluation

**What was built:** the identical `eval/harness.js` run a second time with
retrieval enabled (`npm run eval:post-rag` → `eval/results/post_rag_results.json`),
plus `eval/compare.js`, which diffs the two result files and writes
`eval/results/comparison.md` with a metric-by-metric table and an honest,
direction-dependent interpretation (it writes different language depending
on whether the delta is positive, negative, or zero — not just "RAG
helped").

**Why:** "we added RAG" is a claim. "Factual accuracy went from 0 to 0.875
on the same 24-case test set, measured, and here's the one case that still
fails and why" is evidence. This is the entire point of running the
harness twice against a fixed dataset instead of once.

**The real, measured result:**

| Metric | Baseline | Post-RAG |
|---|---|---|
| Routing accuracy | 1.0 | 1.0 |
| False escalation rate | 0 | 0 |
| Missed escalation rate | 0 | 0 |
| Factual accuracy | 0 | 0.875 |

Routing/escalation metrics are unchanged, as expected — retrieval only
injects context into the agent call, it doesn't touch the deterministic
guardrail paths or the complaint-keyword detection. The 0 → 0.875 factual
accuracy jump is the actual, attributable effect of retrieval, because
everything else about the run was held identical (same test set, same
agent code, same synthetic clock).

**The one remaining failure, diagnosed, not hidden:** "how much does the
Foundations course cost?" retrieves the Advanced-course chunk instead of
the Foundations chunk. Root cause, confirmed with a direct scoring
comparison: both chunks share the same three overlapping query terms
(foundation/course/cost), but the Advanced-course chunk is shorter, so raw
term-frequency-over-document-length gives it a marginally higher cosine
score (0.4929 vs 0.4393) even though the Foundations chunk is the more
relevant one. This is a genuine, well-understood TF-IDF limitation (see
stage 2 brief) — not fixed here, on purpose, because tuning it away on a
single test case risks overfitting the retrieval logic to this one dataset
rather than the underlying problem.

**Alternatives considered for closing that last gap:** (a) BM25-style
length normalization — the more targeted, appropriate next step if this
were being taken further; (b) embeddings — solves it but reintroduces the
external-dependency cost this stage explicitly avoided; (c) tune the
`topK`/`minScore` thresholds — rejected as fragile, single-case tuning
rather than a real fix.

**Failure modes of the evaluation itself:** 24 cases is a small sample —
0.875 means 7/8 gradable cases correct, not a statistically robust
percentage. Stated as such rather than presented with false precision.

**How it was tested:** the comparison script's own interpretation logic
was verified against real output (this is not a canned template — the
`if (factDelta > 0) / < 0 / === 0` branches were all read and confirmed to
match the actual JSON before trusting the generated markdown).

**What you should be able to explain/demonstrate yourself:** the exact
before/after numbers above, unaided; the specific root cause of the one
failing case (not just "it's a limitation" — the actual length-bias
mechanism); why re-running the harness after RAG, against the same
dataset, is what makes this evidence rather than a claim; what you would
do next if asked to fix the remaining case (BM25 length normalization,
named specifically).
