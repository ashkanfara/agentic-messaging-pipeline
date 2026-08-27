import { test } from "node:test";
import assert from "node:assert/strict";
import { AnthropicProvider } from "../src/llm/anthropicProvider.js";

// This class was previously entirely untested — reasonably, since it needs
// a real API key to call the real endpoint. These tests cover the two
// things that ARE genuinely testable without network access or a key: the
// misconfiguration guard, and the exact shape of the request it builds
// (via a stubbed global.fetch). Neither test proves the class works
// against the real Anthropic API — see LIMITATIONS.md.

test("throws a clear error instead of calling fetch when no API key is configured", async () => {
  const provider = new AnthropicProvider({});
  await assert.rejects(
    () => provider.complete({ systemPrompt: "sys", userMessage: "hi" }),
    /requires ANTHROPIC_API_KEY/
  );
});

test("sends the expected request shape and parses a successful response", async () => {
  const originalFetch = global.fetch;
  let capturedUrl, capturedInit;
  global.fetch = async (url, init) => {
    capturedUrl = url;
    capturedInit = init;
    return {
      ok: true,
      json: async () => ({ content: [{ type: "text", text: "hello from claude" }] }),
    };
  };

  try {
    const provider = new AnthropicProvider({ ANTHROPIC_API_KEY: "test-key", ANTHROPIC_MODEL: "test-model" });
    const result = await provider.complete({
      systemPrompt: "You are a helpful agent.",
      userMessage: "hi",
      context: "some retrieved fact",
    });

    assert.equal(result, "hello from claude");
    assert.equal(capturedUrl, "https://api.anthropic.com/v1/messages");
    assert.equal(capturedInit.headers["x-api-key"], "test-key");
    const body = JSON.parse(capturedInit.body);
    assert.equal(body.model, "test-model");
    assert.equal(body.messages[0].content, "hi");
    assert.match(body.system, /some retrieved fact/); // context gets composed into the system prompt
  } finally {
    global.fetch = originalFetch;
  }
});

test("surfaces a non-ok response as a thrown error with the status and body", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 401, text: async () => "invalid api key" });
  try {
    const provider = new AnthropicProvider({ ANTHROPIC_API_KEY: "bad-key" });
    await assert.rejects(
      () => provider.complete({ systemPrompt: "sys", userMessage: "hi" }),
      /Anthropic API error 401/
    );
  } finally {
    global.fetch = originalFetch;
  }
});
