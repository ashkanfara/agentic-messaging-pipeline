// LLM provider interface. Everything downstream (agent, routing, eval
// harness) depends on this shape, not on a specific vendor SDK — the real
// system and this reference implementation can both be tested without a
// live API key by swapping in MockProvider.

/**
 * @typedef {Object} LLMProvider
 * @property {(args: {systemPrompt: string, userMessage: string, context?: string}) => Promise<string>} complete
 */

export function getProvider(env = process.env) {
  const which = (env.LLM_PROVIDER || "mock").toLowerCase();
  if (which === "anthropic") {
    // Lazy import so the mock path never requires the SDK to be installed
    // or a key to be present.
    return import("./anthropicProvider.js").then((m) => new m.AnthropicProvider(env));
  }
  return import("./mockProvider.js").then((m) => new m.MockProvider());
}
