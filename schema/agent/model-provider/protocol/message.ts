import { Type, type Static } from "@sinclair/typebox";
import { JsonSchema } from "#schema/shared/json.js";
import { ToolTurnSchema } from "./turn.js";

export const ToolObservationSchema = Type.Object({
  role: Type.Literal("tool"),
  turn: ToolTurnSchema,
  value: JsonSchema,
}, { additionalProperties: false });

export const ModelMessageSchema = Type.Union([
  Type.Object({
    role: Type.Union([Type.Literal("member"), Type.Literal("agent")]),
    text: Type.String(),
  }, { additionalProperties: false }),
  ToolObservationSchema,
]);

export type ToolObservation = Static<typeof ToolObservationSchema>;
export type ModelMessage = Static<typeof ModelMessageSchema>;
