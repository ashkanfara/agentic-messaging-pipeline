# Baseline vs. post-RAG evaluation — real measured results

Same labeled test set (`eval/dataset/test_set.json`, n=24), run twice against the identical routing/guardrail pipeline — retrieval disabled for baseline, enabled for post-RAG. MockProvider was used both times (see `src/llm/mockProvider.js` for why); these are not live-Claude numbers.

| Metric | Baseline (no RAG) | Post-RAG | Delta |
|---|---|---|---|
| routingAccuracy | 1 | 1 | 0 |
| falseEscalationRate | 0 | 0 | 0 |
| missedEscalationRate | 0 | 0 | 0 |
| factualAccuracy | 0 | 0.875 | 0.875 |

## Interpretation

- Retrieval **improved** factual accuracy by 0.875 (0 → 0.875) on this test set. This is the honest, measured effect of RAG on this system, not an assumed one.
- Routing accuracy and escalation rates were unaffected by enabling retrieval, as expected — the retrieval layer only injects context for the agent call and doesn't touch the deterministic guardrail paths (echo/blocklist/opt-out) or complaint detection.

## Per-case factual results

| Case | Category | Baseline reply | Post-RAG reply | Baseline correct? | Post-RAG correct? |
|---|---|---|---|---|---|
| factual-price-1 | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! The Advanced course (cohort) costs $690 AUD and requires the Foundations cohort as a prerequisite." | ❌ | ❌ |
| factual-price-2 | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! The Advanced course (cohort) costs $690 AUD and requires the Foundations cohort as a prerequisite." | ❌ | ✅ |
| factual-payment-plan | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! A 3-month payment plan is available for the Advanced cohort at $240 AUD per month." | ❌ | ✅ |
| factual-schedule-1 | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! New Foundations cohorts start on the first Monday of each month. Advanced cohorts start quarterly, in February, May, August and November." | ❌ | ✅ |
| factual-class-time | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! Live sessions run Tuesdays and Thursdays, 6:30pm-8:00pm Melbourne time (AEST/AEDT), and are recorded for anyone who can't attend live." | ❌ | ✅ |
| factual-refund | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! Refunds are available in full within the first 7 days of a cohort starting, and are not available after that point once live sessions have begun." | ❌ | ✅ |
| factual-cert | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! A completion certificate is issued after finishing at least 80% of the live sessions or their recordings, plus the final project." | ❌ | ✅ |
| factual-groupsize | factual_covered | "Thanks for your interest! Details vary, feel free to check our page or ask again and I'll try to help." | "Thanks for asking! Cohort group size is capped at 25 students to keep live Q&A sessions workable." | ❌ | ✅ |
