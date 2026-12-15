import type { ModelContext, ModelMessage, ModelTurn } from "#schema/agent/protocol/index.js";
import type { Json } from "#schema/shared/json.js";
import { parseJsonArguments, parseReply, parseToolTurn } from "../../parse-turn.js";
import { functionDefinition } from "../shared/openai-tools.js";

function inputItems(provider: string, message: ModelMessage): Json[] {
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

function isObject(value: Json): value is Record<string, Json> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function decodeResponsesTurn(provider: string, output: Json[]): ModelTurn {
  if (!Array.isArray(output) || !output.every(isObject)) throw new Error("Invalid Responses output.");
  const calls = output.filter(item => item.type === "function_call");
  const text = output.filter(item => item.type === "message")
    .flatMap(item => Array.isArray(item.content) ? item.content : [])
    .filter(isObject)
    .filter(part => part.type === "output_text" && typeof part.text === "string")
    .map(part => part.text).join("");
  if (calls.length > 1) throw new Error("Expected one function call.");
  const item = calls[0];
  if (item) {
    return parseToolTurn(item.call_id, item.name, parseJsonArguments(item.arguments), {
      ...(text && { text }),
      continuation: { provider, items: output },
    });
  }
  return parseReply(text);
}

export function encodeResponsesRequest(provider: string, model: string, context: ModelContext) {
  return {
    model,
    instructions: context.instructions.join("\n"),
    input: context.history.flatMap(message => inputItems(provider, message)),
    ...(context.tools.length && {
      tools: context.tools.map(tool => ({ type: "function", ...functionDefinition(tool) })),
      parallel_tool_calls: false,
      include: ["reasoning.encrypted_content"],
    }),
    stream: true,
    store: false,
  };
}
