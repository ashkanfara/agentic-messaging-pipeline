import { interpretAgentOutput } from "../guardrails/sentinels.js";

/**
 * Thin orchestration layer: build the prompt, call the provider, interpret
 * the sentinel convention. Retrieval is optional and injected by the
 * caller (src/rag/retrieve.js) — the agent itself has no opinion on
 * whether RAG is enabled, which is what let the eval harness run the exact
 * same agent code baseline vs. post-RAG and attribute the difference to
 * retrieval alone.
 */
export class Agent {
  constructor({ provider, persona }) {
    this.provider = provider;
    this.persona = persona;
  }

  /**
   * @param {string} message - inbound user text
   * @param {string} [retrievedContext] - grounding text from the RAG layer, if any
   */
  async respond(message, retrievedContext) {
    const raw = await this.provider.complete({
      systemPrompt: this.persona,
      userMessage: message,
      context: retrievedContext,
    });
    return interpretAgentOutput(raw);
  }
}
