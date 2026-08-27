// Shared tokenizer used by both the TF-IDF index and the mock provider's
// context-matching, so "does this catalogue answer that question" is
// judged the same way retrieval itself judges it.
//
// Includes a deliberately tiny suffix-stripping step (plural/verb "-s"/"-es"
// only) — NOT a full stemmer (no Porter/Snowball). This is a documented
// simplification: it fixes the most common real mismatch ("cost" vs
// "costs") for near-zero complexity, but it will NOT catch irregular forms
// or genuine synonyms ("course" vs "cohort" is a wording choice in the
// catalogue text itself, not something stemming can fix — see
// docs/interview-briefs/02-rag-implementation.md for the honest limitation
// this implies: lexical retrieval cannot bridge a real vocabulary gap the
// way embeddings can).

const STOPWORDS = new Set([
  "the", "a", "an", "is", "are", "do", "does", "you", "your", "of", "to", "for", "in", "on",
  "and", "or", "it", "this", "that", "i", "we", "how", "what", "when", "there", "with", "be",
]);

// NOTE: this had a real bug during development — an earlier version
// stripped any trailing "-es" unconditionally, which turned "times" into
// "tim" (wrongly treating the word as a "box"/"boxes"-style plural instead
// of "time"/"times"). Caught by the evaluation harness returning a wrong
// answer for a "what are your class times" test case, not by inspection.
// Fixed by only treating "-es" as a plural suffix after the letters that
// actually trigger it in English (s/x/z/ch/sh); everything else falls back
// to stripping a bare trailing "s".
function lightStem(word) {
  if (word.length <= 4) return word;
  if (/(?:s|x|z|ch|sh)es$/.test(word)) return word.slice(0, -2); // boxes->box, watches->watch
  if (word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1); // costs->cost, times->time
  return word;
}

export function tokenize(text, { dropStopwords = true } = {}) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1)
    .filter((w) => !dropStopwords || !STOPWORDS.has(w))
    .map(lightStem);
}
