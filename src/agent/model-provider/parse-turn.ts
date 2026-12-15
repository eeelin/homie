import { Value } from "@sinclair/typebox/value";
import { ReplyTurnSchema, ToolTurnSchema, type ReplyTurn, type ToolTurn } from "#schema/agent/protocol/index.js";

export function parseReply(text: unknown): ReplyTurn {
  const turn = { kind: "reply", text };
  if (!Value.Check(ReplyTurnSchema, turn)) throw new Error("The model returned no text.");
  return turn;
}

export function parseToolTurn(
  id: unknown,
  name: unknown,
  input: unknown,
  options: Pick<ToolTurn, "text" | "continuation"> = {},
): ToolTurn {
  const turn = { kind: "tool", call: { id, name, input }, ...options };
  if (!Value.Check(ToolTurnSchema, turn)) throw new Error("Invalid tool call.");
  return turn;
}

export function parseJsonArguments(args: unknown): unknown {
  if (typeof args !== "string") throw new Error("Missing tool arguments.");
  try {
    return JSON.parse(args);
  } catch {
    throw new Error("Invalid JSON in tool arguments.");
  }
}
