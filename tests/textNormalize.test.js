import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize } from "../src/rag/textNormalize.js";

test("tokenize strips simple plural 's' without mangling '-es' words ending in a bare 'e'", () => {
  // Regression test: an earlier version of lightStem stripped any trailing
  // "-es" unconditionally and turned "times" into "tim". Found via the
  // evaluation harness giving a wrong answer for a real test case, not by
  // code review — kept as a permanent regression test.
  assert.deepEqual(tokenize("times"), ["time"]);
  assert.deepEqual(tokenize("costs"), ["cost"]);
  assert.deepEqual(tokenize("includes"), ["include"]);
});

test("tokenize correctly handles genuine -es plurals (box/watch/glass forms)", () => {
  assert.deepEqual(tokenize("boxes"), ["box"]);
  assert.deepEqual(tokenize("watches"), ["watch"]);
  assert.deepEqual(tokenize("glasses"), ["glass"]);
});

test("tokenize drops stopwords and short tokens", () => {
  assert.deepEqual(tokenize("what are your class times"), ["class", "time"]);
});

test("tokenize does not mangle words ending in double-s", () => {
  assert.deepEqual(tokenize("glass"), ["glass"]);
});
