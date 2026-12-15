import type { ModelContext, ModelMessage, ModelTurn } from "#schema/agent/protocol/index.js";
import { parseJsonArguments, parseReply, parseToolTurn } from "../../parse-turn.js";
import { functionDefinition } from "../shared/openai-tools.js";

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

export function encodeChatRequest(model: string, context: ModelContext) {
  return {
    model,
    messages: [
      ...context.instructions.map(content => ({ role: "system", content })),
      ...context.history.flatMap(messages),
    ],
    ...(context.tools.length && {
      tools: context.tools.map(tool => ({ type: "function", function: functionDefinition(tool) })),
      parallel_tool_calls: false,
    }),
  };
}

export function decodeChatTurn(result: { choices?: Completion[] } | null): ModelTurn {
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
    return parseToolTurn(id, fn?.name, parseJsonArguments(fn?.arguments), typeof text === "string" ? { text } : {});
  }
  return parseReply(text);
}
