import type { ModelContext, ModelMessage, ModelProvider, ModelTurn } from "../provider-types.js";
import { parseToolCall } from "../tool-call.js";
import { functionDefinition } from "./tools.js";

function messages(message: ModelMessage): object[] {
  if (message.role !== "tool") {
    return [{ role: message.role === "member" ? "user" : "assistant", content: message.text }];
  }
  const { call, text } = message.turn;
  return [
    {
      role: "assistant", content: text ?? null,
      tool_calls: [{
        id: call.id, type: "function",
        function: { name: call.name, arguments: JSON.stringify(call.input) },
      }],
    },
    { role: "tool", tool_call_id: call.id, content: JSON.stringify(message.value) },
  ];
}

interface Completion {
  finish_reason?: string;
  message?: {
    content?: unknown;
    tool_calls?: { id?: unknown; type?: unknown; function?: { name?: unknown; arguments?: unknown } }[];
  };
}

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
          ...context.history.flatMap(messages),
        ],
        ...(context.tools.length && {
          tools: context.tools.map(tool => ({ type: "function", function: functionDefinition(tool) })),
          parallel_tool_calls: false,
        }),
      }),
    });
    if (!response.ok) throw new Error(`Model request failed (HTTP ${response.status}).`);
    const result = await response.json() as { choices?: Completion[] } | null;
    const choice = result?.choices?.[0];
    const text = choice?.message?.content;
    const calls = choice?.message?.tool_calls;
    if (calls != null && !Array.isArray(calls)) throw new Error("Invalid tool calls.");
    if (calls?.length || choice?.finish_reason === "tool_calls") {
      if (choice?.finish_reason && choice.finish_reason !== "tool_calls") throw new Error("Incomplete tool call.");
      if (calls?.length !== 1 || calls[0]?.type !== "function") {
        throw new Error("Expected one function call.");
      }
      const { id, function: fn } = calls[0];
      const call = parseToolCall(id, fn?.name, fn?.arguments);
      return { kind: "tool", call, ...(typeof text === "string" && { text }) };
    }
    if (typeof text !== "string" || !text.trim()) throw new Error("The model returned no text.");
    return { kind: "reply", text };
  }
}
