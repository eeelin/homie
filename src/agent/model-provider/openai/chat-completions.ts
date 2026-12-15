import type { ModelContext, ModelTurn } from "#schema/agent/protocol/index.js";
import type { ModelProvider } from "../provider-types.js";
import { encodeChatRequest, decodeChatTurn } from "../codecs/chat-completions/index.js";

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
      body: JSON.stringify(encodeChatRequest(this.model, context)),
    });
    if (!response.ok) throw new Error(`Model request failed (HTTP ${response.status}).`);
    return decodeChatTurn(await response.json());
  }
}
