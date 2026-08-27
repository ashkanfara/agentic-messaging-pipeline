import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { chunkEntries } from "./chunk.js";
import { TfidfIndex } from "./tfidfIndex.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadCatalogue(path = join(__dirname, "catalogue", "services.json")) {
  const raw = readFileSync(path, "utf-8");
  return JSON.parse(raw);
}

/**
 * The retriever handed to Router. Matches the {retrieve(query)} interface
 * router.js expects.
 */
export class CatalogueRetriever {
  constructor({ catalogue = loadCatalogue(), minScore = 0.1, topK = 2 } = {}) {
    const chunks = chunkEntries(catalogue.entries);
    this.index = new TfidfIndex(chunks);
    this.minScore = minScore;
    this.topK = topK;
  }

  /**
   * @param {string} query
   * @returns {{context: string, topScore: number}|null}
   */
  retrieve(query) {
    const results = this.index.search(query, { topK: this.topK });
    if (results.length === 0 || results[0].score < this.minScore) return null;
    const context = results.map((r) => r.chunk.text).join("\n");
    return { context, topScore: results[0].score };
  }
}
