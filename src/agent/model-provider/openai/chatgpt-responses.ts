import type { ModelContext, ModelProvider, ModelTurn } from "../provider-types.js";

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
      body: JSON.stringify({
        model: this.model,
        instructions: context.instructions.join("\n"),
        input: context.history.map(({ role, text }) => ({
          role: role === "member" ? "user" : "assistant",
          content: text,
        })),
        stream: true,
        store: false,
      }),
    });
    if (response.status === 401) throw new Error("ChatGPT rejected the saved authorization. Restart with the same config and --reauthorize.");
    if (!response.ok || !response.body) throw new Error(`ChatGPT request failed (HTTP ${response.status}).`);
    return { kind: "reply", text: await readCompletedReply(response.body) };
  }
}

export async function readCompletedReply(body: ReadableStream<Uint8Array>): Promise<string> {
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
          response?: { output?: { type: string; content?: { type: string; text?: string }[] }[] };
        };
        if (event.type === "response.completed") {
          const text = event.response?.output?.filter(item => item.type === "message")
            .flatMap(item => item.content ?? []).filter(item => item.type === "output_text")
            .map(item => item.text ?? "").join("");
          if (!text?.trim()) throw new Error("ChatGPT returned no text.");
          return text;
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
