// Real Claude API path. Not exercised in this repo's automated tests or
// evaluation runs — no API key is present in this environment, and none
// should ever be committed (see .env.example). This file exists so the
// architecture is complete and swappable, and so the HTTP call shape is
// reviewable, but its correctness has NOT been verified end-to-end here.
//
// LIMITATION (state this honestly): everything in eval/results/ was
// produced against MockProvider, not this class. Treat any claim of
// "tested against Claude" as false until this path has actually been run.

export class AnthropicProvider {
  constructor(env = process.env) {
    this.apiKey = env.ANTHROPIC_API_KEY;
    this.model = env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  }

  async complete({ systemPrompt, userMessage, context }) {
    if (!this.apiKey) {
      throw new Error(
        "AnthropicProvider requires ANTHROPIC_API_KEY. Set LLM_PROVIDER=mock to run without a real API key."
      );
    }

    const composedSystem = context
      ? `${systemPrompt}\n\nRelevant retrieved information (use only this for factual claims):\n${context}`
      : systemPrompt;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 300,
        system: composedSystem,
        messages: [{ role: "user", content: userMessage }],
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Anthropic API error ${res.status}: ${body}`);
    }

    const data = await res.json();
    return data?.content?.[0]?.text ?? "";
  }
}
