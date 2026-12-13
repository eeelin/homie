import { Value } from "@sinclair/typebox/value";
import { ToolCallSchema, type ToolCall } from "#schema/agent/model-provider/protocol.js";

export function parseToolCall(id: unknown, name: unknown, args: unknown): ToolCall {
  if (typeof args !== "string") throw new Error("Missing tool arguments.");
  let input: unknown;
  try {
    input = JSON.parse(args);
  } catch {
    throw new Error("Invalid JSON in tool arguments.");
  }
  const call = { id, name, input };
  if (!Value.Check(ToolCallSchema, call)) throw new Error("Invalid tool call.");
  return call;
}
