import type { Json } from "#schema/shared/json.js";
import type { ModelContext, ModelTurn } from "#schema/agent/protocol/index.js";
import type { ModelProvider } from "../provider-types.js";
import { encodeResponsesRequest, decodeResponsesTurn } from "../codecs/openai-responses.js";

const provider = "openai-responses";

export class ChatGptResponsesProvider implements ModelProvider {
  constructor(private readonly model: string, private readonly accessToken: () => Promise<string>) {}

  async next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn> {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      redirect: "error",
      signal,
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(encodeResponsesRequest(provider, this.model, context)),
    });
    if (response.status === 401) throw new Error("ChatGPT rejected the saved authorization. Restart with the same config and --reauthorize.");
    if (!response.ok || !response.body) throw new Error(`ChatGPT request failed (HTTP ${response.status}).`);
    return readCompletedTurn(response.body);
  }
}

async function readCompletedTurn(body: ReadableStream<Uint8Array>): Promise<ModelTurn> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      for (let boundary = /\r?\n\r?\n/.exec(buffer); boundary; boundary = /\r?\n\r?\n/.exec(buffer)) {
        const data = buffer.slice(0, boundary.index).split(/\r?\n/)
          .filter(line => line.startsWith("data:")).map(line => line.slice(5).trimStart()).join("\n");
        buffer = buffer.slice(boundary.index + boundary[0].length);
        if (!data || data === "[DONE]") continue;
        const event = JSON.parse(data) as {
          type?: string;
          response?: { output?: Json[] };
        };
        if (event.type === "response.completed") {
          return decodeResponsesTurn(provider, event.response?.output ?? []);
        }
        if (event.type === "error" || event.type === "response.failed" || event.type === "response.incomplete") {
          throw new Error("ChatGPT did not complete the response.");
        }
      }
    }
    throw new Error("ChatGPT stream ended before the response completed.");
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
