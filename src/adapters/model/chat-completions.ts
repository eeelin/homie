import type { ModelContext, ModelProvider, ModelTurn } from "../../agent/model-provider.js";

export class ChatCompletionsProvider implements ModelProvider {
  constructor(
    private readonly endpoint: string,
    private readonly model: string,
    private readonly apiKey: string | undefined,
  ) {}

  async next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      redirect: "error",
      signal,
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          ...context.instructions.map(content => ({ role: "system", content })),
          ...context.history.map(({ role, text }) => ({
            role: role === "member" ? "user" : "assistant",
            content: text,
          })),
        ],
      }),
    });
    if (!response.ok) throw new Error(`Model request failed (HTTP ${response.status}).`);
    const result = await response.json() as { choices?: { message?: { content?: unknown } }[] } | null;
    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) throw new Error("The model returned no text.");
    return { kind: "reply", text };
  }
}
