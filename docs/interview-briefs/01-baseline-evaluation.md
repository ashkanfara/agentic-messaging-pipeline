# Interview brief: baseline evaluation harness

**What was built:** a 24-case labeled synthetic test set
(`eval/dataset/test_set.json`) covering echo, blocklist, opt-out, spam,
complaints, compliments, greetings, and factual questions (some covered by
the catalogue, some deliberately not). A harness (`eval/harness.js`) that
runs every case through the real routing/guardrail/agent pipeline and
computes four metrics (`eval/metrics.js`, unit-tested independently of the
harness): routing accuracy, false-escalation rate, missed-escalation rate,
factual accuracy. Run with retrieval OFF first, to get `eval/results/baseline_results.json`.

**Why this came before RAG, not after:** if RAG is built first and
evaluated once, "it works" is an assertion. Evaluating twice against the
identical dataset — once before RAG exists, once after — turns it into a
measured delta. This was an explicit, deliberate reordering from the
original week-by-week plan once the architectural-justification pass
identified it.

**Architecture:** metrics are pure functions (`eval/metrics.js`) tested in
isolation from the harness, so a metric bug and a pipeline bug can't be
confused with each other. The harness uses a fixed synthetic clock
(`clock += 37` per message) instead of `Date.now()`, so latency numbers and
event ordering are reproducible across runs — deliberately not realistic
timing, deliberately deterministic.

**Alternatives considered:** a single "did it pass" boolean per case was
rejected — routing accuracy, false/missed escalation, and factual accuracy
are different failure modes with different costs (a missed escalation is
worse than a wrong greeting), so they're tracked separately rather than
collapsed into one pass rate.

**Failure modes:** the dataset is small (24 cases) and synthetic — it
cannot catch every real-world phrasing, and a system that scores 100% here
could still fail on real traffic phrased very differently. This is stated
directly rather than implied to be comprehensive.

**How it was tested:** the metrics functions have their own unit tests
(`tests/metrics.test.js`) with hand-computed expected values, including
edge cases (empty input returns `null`, not `NaN` or a divide-by-zero).
The harness itself was run for real: baseline result was
`{routingAccuracy: 1, falseEscalationRate: 0, missedEscalationRate: 0,
factualAccuracy: 0}` — the 0 on factual accuracy is expected and correct
(no retrieval means no grounded facts yet), not a bug.

**What you should be able to explain/demonstrate yourself:** why
`falseEscalationRate` and `missedEscalationRate` are computed over
different subsets of the data (non-complaints vs. complaints) rather than
one combined "escalation accuracy" number; why the harness reuses one
labeled dataset for both baseline and post-RAG runs instead of two
different datasets; what a false escalation costs a real business (a human
gets pulled in for nothing) versus what a missed escalation costs (a real
complaint goes unanswered) and why that asymmetry matters more than a
single aggregate score.
