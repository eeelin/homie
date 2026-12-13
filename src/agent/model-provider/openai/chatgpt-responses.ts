import type { ModelContext, ModelMessage, ModelProvider, ModelTurn } from "../provider-types.js";
import type { Json } from "#shared/json.js";
import { parseToolCall } from "../tool-call.js";
import { functionDefinition } from "./tools.js";

const provider = "openai-responses";

function inputItems(message: ModelMessage): Json[] {
  if (message.role !== "tool") {
    return [{ role: message.role === "member" ? "user" : "assistant", content: message.text }];
  }
  const { call, continuation, text } = message.turn;
  const items = continuation?.provider === provider ? continuation.items : [
    ...(text ? [{ role: "assistant", content: text }] : []),
    { type: "function_call", call_id: call.id, name: call.name, arguments: JSON.stringify(call.input) },
  ];
  return [...items, { type: "function_call_output", call_id: call.id, output: JSON.stringify(message.value) }];
}

type OutputItem = {
  [key: string]: Json;
  type: string;
  content?: { type: string; text?: string }[];
};

function completedTurn(output: OutputItem[]): ModelTurn {
  const calls = output.filter(item => item.type === "function_call");
  const text = output.filter(item => item.type === "message")
    .flatMap(item => item.content ?? [])
    .filter(part => part.type === "output_text" && typeof part.text === "string")
    .map(part => part.text).join("");
  if (calls.length > 1) throw new Error("Expected one function call.");
  const item = calls[0];
  if (item) {
    const call = parseToolCall(item.call_id, item.name, item.arguments);
    return { kind: "tool", call, ...(text && { text }), continuation: { provider, items: output } };
  }
  if (!text.trim()) throw new Error("ChatGPT returned no text.");
  return { kind: "reply", text };
}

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
        input: context.history.flatMap(inputItems),
        ...(context.tools.length && {
          tools: context.tools.map(tool => ({ type: "function", ...functionDefinition(tool) })),
          parallel_tool_calls: false,
          include: ["reasoning.encrypted_content"],
        }),
        stream: true,
        store: false,
      }),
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
          response?: { output?: OutputItem[] };
        };
        if (event.type === "response.completed") {
          return completedTurn(event.response?.output ?? []);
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
