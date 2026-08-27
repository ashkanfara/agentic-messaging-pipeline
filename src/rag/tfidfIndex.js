// A from-scratch TF-IDF + cosine-similarity index.
//
// WHY TF-IDF INSTEAD OF EMBEDDINGS: see docs/architecture-diagrams.md and
// the audit's justification table for the full reasoning. Short version —
// this catalogue is ~10 short, lexically distinct facts. TF-IDF needs no
// external embedding API (no key, no cost, no network dependency, fully
// reproducible in CI and in this evaluation harness), and at this vocabulary
// size it performs the retrieval job correctly. Embeddings become the
// right choice once questions are phrased very differently from the source
// text (paraphrase/semantic matching) or the catalogue grows into the
// hundreds of entries — documented explicitly as a scale trigger, not
// dismissed as unnecessary forever.

import { tokenize } from "./textNormalize.js";

export class TfidfIndex {
  /**
   * @param {Array<{id: string, topic: string, text: string}>} chunks
   */
  constructor(chunks) {
    this.chunks = chunks;
    this._docTokens = chunks.map((c) => tokenize(c.text));
    this._idf = computeIdf(this._docTokens);
    this._docVectors = this._docTokens.map((tokens) => this._vectorize(tokens));
  }

  _vectorize(tokens) {
    const tf = {};
    for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
    const vec = {};
    for (const [term, count] of Object.entries(tf)) {
      const idf = this._idf[term] ?? 0;
      vec[term] = (count / tokens.length) * idf;
    }
    return vec;
  }

  /**
   * @returns {Array<{chunk: object, score: number}>} sorted descending by score
   */
  search(query, { topK = 3 } = {}) {
    const queryVec = this._vectorize(tokenize(query));
    const scored = this._docVectors.map((docVec, i) => ({
      chunk: this.chunks[i],
      score: cosineSimilarity(queryVec, docVec),
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK).filter((r) => r.score > 0);
  }
}

function computeIdf(docTokensList) {
  const df = {};
  for (const tokens of docTokensList) {
    for (const term of new Set(tokens)) {
      df[term] = (df[term] || 0) + 1;
    }
  }
  const n = docTokensList.length;
  const idf = {};
  for (const [term, count] of Object.entries(df)) {
    idf[term] = Math.log((n + 1) / (count + 1)) + 1; // smoothed idf, never zero/negative
  }
  return idf;
}

function cosineSimilarity(a, b) {
  const terms = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0, magA = 0, magB = 0;
  for (const term of terms) {
    const va = a[term] || 0;
    const vb = b[term] || 0;
    dot += va * vb;
    magA += va * va;
    magB += vb * vb;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}
