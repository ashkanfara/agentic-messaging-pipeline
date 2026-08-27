# Interview brief: RAG implementation

**What was built:** a synthetic business catalogue
(`src/rag/catalogue/services.json`, 10 facts about a fictional online
course business), a chunker (`src/rag/chunk.js`) that passes short entries
through and splits long ones on sentence boundaries, a from-scratch TF-IDF
index with cosine similarity (`src/rag/tfidfIndex.js`), a shared tokenizer
with light suffix-stripping (`src/rag/textNormalize.js`), and a retriever
(`src/rag/retrieve.js`) matching the `{retrieve(query)}` interface the
router expects.

**Why (the specific use case, not "RAG because it's on job descriptions"):**
grounding factual business/service-info answers (pricing, schedule, refund
policy) so the agent states real facts instead of guessing. The existing
architecture doesn't solve this — the agent's persona prompt has no
mechanism to know facts that live outside the prompt, and hardcoding them
into the prompt doesn't scale past a handful of facts or survive them
changing. Important honesty check: the REAL production system, at its
actual current scale (a handful of real conversations, a small fixed set
of things it needs to say), doesn't clearly need this yet — this was built
at a realistically larger synthetic scale specifically to make the
retrieval problem genuine rather than trivial.

**Why TF-IDF instead of embeddings:** no external embedding API means no
key, no cost, no network dependency, and full reproducibility in CI and in
this repo's own evaluation harness. At ~10 short, lexically distinct
facts, TF-IDF is capable of doing the retrieval job correctly. This is a
scale-and-shape decision, not a claim that TF-IDF is always better —
stated explicitly as a "when this stops being true" trigger below.

**Alternatives considered:** OpenAI/Voyage embeddings (rejected: adds a
paid, networked dependency for a catalogue this small and this lexically
distinct); a hardcoded lookup table keyed by topic (rejected: doesn't
generalize to phrasing the author didn't anticipate, which is the actual
problem being solved).

**Trade-offs / failure modes — found for real, not hypothesized:**
1. **Vocabulary/synonym gap:** the catalogue said "cohort," a realistic
   question said "course." Lexical matching can't bridge that on its own —
   fixed here by adding "course" as a natural parenthetical in the
   catalogue text (a legitimate FAQ-copywriting fix), but this is exactly
   the kind of gap embeddings handle automatically via semantic
   similarity. **This is the real trigger for moving to embeddings**: once
   questions are phrased very differently from the source text, or the
   catalogue grows into the hundreds of entries.
2. **Document-length normalization bias:** confirmed via the evaluation
   run (see stage 3 brief) — a shorter, tangentially-related chunk can
   outscore a longer, more directly relevant one because raw TF/document-length
   favors short documents. This is a known TF-IDF weakness; BM25's length
   normalization or embeddings both address it. Not fixed here — documented
   as the honest remaining limitation instead of tuned away.
3. **A real stemmer bug was caught by the evaluation harness itself**, not
   by code review: an early version of the suffix-stripper turned "times"
   into "tim" (treating it like a "boxes→box"-style plural incorrectly).
   Fixed with a narrower rule (only strip "-es" after s/x/z/ch/sh) and
   locked in with a permanent regression test
   (`tests/textNormalize.test.js`). This is a genuinely useful thing to be
   able to narrate: the eval harness didn't just measure quality, it found
   a real bug.

**How it was tested:** `tests/rag.test.js` (chunking, ranking order, empty
result on unrelated queries, catalogue loads without throwing) and
`tests/textNormalize.test.js` (the stemmer regression test above) — 12
tests total across the two files, plus the end-to-end evaluation run in
stage 3.

**What you should be able to explain/demonstrate yourself:** what TF-IDF
and cosine similarity actually compute, in your own words, without
reading the code; why idf uses a `log((n+1)/(df+1))+1` smoothed form
instead of raw `log(n/df)` (avoids zero/negative weights and division by
zero when a term appears in every document); the exact vocabulary-gap and
length-bias limitations above, unprompted; when you would actually
recommend switching to embeddings for a system like this, with a specific
trigger condition rather than "embeddings are better."
