import { test } from "node:test";
import assert from "node:assert/strict";
import { getProvider } from "../src/llm/provider.js";
import { MockProvider } from "../src/llm/mockProvider.js";
import { AnthropicProvider } from "../src/llm/anthropicProvider.js";

// getProvider's mock-vs-real branching had no direct test — it was only
// ever exercised indirectly through the server always being run with
// LLM_PROVIDER=mock. This checks the selection logic itself, not just one
// of its two branches.
test("getProvider defaults to MockProvider when LLM_PROVIDER is unset", async () => {
  const provider = await getProvider({});
  assert.ok(provider instanceof MockProvider);
});

test("getProvider returns MockProvider for any non-'anthropic' value", async () => {
  const provider = await getProvider({ LLM_PROVIDER: "mock" });
  assert.ok(provider instanceof MockProvider);
});

test("getProvider returns AnthropicProvider when LLM_PROVIDER=anthropic", async () => {
  const provider = await getProvider({ LLM_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "test-key" });
  assert.ok(provider instanceof AnthropicProvider);
});

test("getProvider selection is case-insensitive", async () => {
  const provider = await getProvider({ LLM_PROVIDER: "Anthropic", ANTHROPIC_API_KEY: "test-key" });
  assert.ok(provider instanceof AnthropicProvider);
});
