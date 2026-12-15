import { Type, type Static } from "@sinclair/typebox";
import { JsonSchema } from "#schema/shared/json.js";
import { ToolCallSchema } from "./tool.js";

// Only the issuing provider interprets these items during replay.
export const ContinuationSchema = Type.Object({
  provider: Type.String({ pattern: "\\S" }),
  items: Type.Array(JsonSchema),
}, { additionalProperties: false });

export const ToolTurnSchema = Type.Object({
  kind: Type.Literal("tool"),
  call: ToolCallSchema,
  text: Type.Optional(Type.String()),
  continuation: Type.Optional(ContinuationSchema),
}, { additionalProperties: false });

export const ReplyTurnSchema = Type.Object({
  kind: Type.Literal("reply"),
  text: Type.String({ pattern: "\\S" }),
}, { additionalProperties: false });

export const ModelTurnSchema = Type.Union([ReplyTurnSchema, ToolTurnSchema]);

export type ReplyTurn = Static<typeof ReplyTurnSchema>;
export type ToolTurn = Static<typeof ToolTurnSchema>;
export type ModelTurn = Static<typeof ModelTurnSchema>;
