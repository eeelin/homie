import { Type, type Static } from "@sinclair/typebox";
import { JsonSchema } from "#schema/shared/json.js";

const ToolNameSchema = Type.String({ pattern: "^[a-zA-Z0-9_-]{1,64}$" });
const JsonObjectSchema = Type.Record(Type.String(), JsonSchema);

export const ToolDescriptorSchema = Type.Object({
  name: ToolNameSchema,
  description: Type.String(),
  inputSchema: Type.Intersect([Type.Object({ type: Type.Literal("object") }), JsonObjectSchema]),
}, { additionalProperties: false });

export const ToolCallSchema = Type.Object({
  id: Type.String({ pattern: "\\S" }),
  name: ToolNameSchema,
  input: JsonObjectSchema,
}, { additionalProperties: false });

export type ToolDescriptor = Static<typeof ToolDescriptorSchema>;
export type ToolCall = Static<typeof ToolCallSchema>;
