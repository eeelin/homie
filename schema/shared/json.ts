import { Type, type Static } from "@sinclair/typebox";

export const JsonSchema = Type.Recursive(self => Type.Union([
  Type.Null(), Type.Boolean(), Type.Number(), Type.String(),
  Type.Array(self), Type.Record(Type.String(), self),
]), { $id: "Json" });

export type Json = Static<typeof JsonSchema>;
