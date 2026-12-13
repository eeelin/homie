import { Type, type Static } from "@sinclair/typebox";

const JsonValue = Type.Recursive(self => Type.Union([
  Type.Null(), Type.Boolean(), Type.Number(), Type.String(),
  Type.Array(self), Type.Record(Type.String(), self),
]));

export const ToolCallSchema = Type.Object({
  id: Type.String({ pattern: "\\S" }),
  name: Type.String({ pattern: "^[a-zA-Z0-9_-]{1,64}$" }),
  input: Type.Record(Type.String(), JsonValue),
}, { additionalProperties: false });

export type ToolCall = Static<typeof ToolCallSchema>;
