import { test } from "node:test";
import assert from "node:assert/strict";
import { TfidfIndex } from "../src/rag/tfidfIndex.js";
import { chunkEntries } from "../src/rag/chunk.js";
import { CatalogueRetriever, loadCatalogue } from "../src/rag/retrieve.js";

test("chunkEntries passes short entries through unchanged", () => {
  const chunks = chunkEntries([{ id: "a", topic: "t", text: "short fact." }]);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].text, "short fact.");
});

test("chunkEntries splits long entries on sentence boundaries", () => {
  const longText = "First sentence about pricing here. Second sentence about schedule here. Third sentence about policy here.";
  const chunks = chunkEntries([{ id: "b", topic: "t", text: longText }], { maxChars: 50 });
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.text.length <= 60); // allow small slack for the trailing sentence
});

test("TfidfIndex ranks the document sharing more distinctive terms higher", () => {
  const chunks = [
    { id: "1", topic: "t", text: "The Foundations cohort costs 450 dollars." },
    { id: "2", topic: "t", text: "Live sessions run Tuesday and Thursday evenings." },
  ];
  const index = new TfidfIndex(chunks);
  const results = index.search("how much does foundations cost", { topK: 2 });
  assert.equal(results[0].chunk.id, "1");
});

test("TfidfIndex returns nothing for a totally unrelated query", () => {
  const chunks = [{ id: "1", topic: "t", text: "The Foundations cohort costs 450 dollars." }];
  const index = new TfidfIndex(chunks);
  const results = index.search("giraffe zoo weather", { topK: 2 });
  assert.equal(results.length, 0);
});

test("loadCatalogue loads the real synthetic services.json without throwing", () => {
  const catalogue = loadCatalogue();
  assert.ok(Array.isArray(catalogue.entries));
  assert.ok(catalogue.entries.length > 0);
});

test("CatalogueRetriever retrieves grounding text for a covered factual question", () => {
  const retriever = new CatalogueRetriever();
  const result = retriever.retrieve("how much does the foundations course cost");
  assert.ok(result);
  assert.match(result.context, /\$450/);
});

test("CatalogueRetriever returns null below the minScore threshold for unrelated text", () => {
  const retriever = new CatalogueRetriever();
  const result = retriever.retrieve("what is the weather like today");
  assert.equal(result, null);
});
