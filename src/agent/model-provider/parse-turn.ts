import { Value } from "@sinclair/typebox/value";
import { ReplyTurnSchema, ToolTurnSchema, type ReplyTurn, type ToolTurn } from "#schema/agent/model-provider/protocol.js";

export function parseReply(text: unknown): ReplyTurn {
  const turn = { kind: "reply", text };
  if (!Value.Check(ReplyTurnSchema, turn)) throw new Error("The model returned no text.");
  return turn;
}

export function parseToolTurn(
  id: unknown,
  name: unknown,
  args: unknown,
  options: Pick<ToolTurn, "text" | "continuation"> = {},
): ToolTurn {
  if (typeof args !== "string") throw new Error("Missing tool arguments.");
  let input: unknown;
  try {
    input = JSON.parse(args);
  } catch {
    throw new Error("Invalid JSON in tool arguments.");
  }
  const turn = { kind: "tool", call: { id, name, input }, ...options };
  if (!Value.Check(ToolTurnSchema, turn)) throw new Error("Invalid tool call.");
  return turn;
}
