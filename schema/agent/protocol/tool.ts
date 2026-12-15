import { Type, type Static, type TSchema } from "@sinclair/typebox";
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

export const ToolWaitingSchema = Type.Object({
  kind: Type.Literal("waiting"),
  reference: Type.String({ pattern: "\\S" }),
}, { additionalProperties: false });

export function toolResultSchema<Output extends TSchema>(output: Output) {
  return Type.Union([
    Type.Object({
      kind: Type.Literal("value"),
      value: output,
    }, { additionalProperties: false }),
    ToolWaitingSchema,
  ]);
}

export const ToolResultSchema = toolResultSchema(JsonSchema);
export type ToolWaiting = Static<typeof ToolWaitingSchema>;
export type ToolResult<Output extends TSchema = typeof JsonSchema> = Static<ReturnType<typeof toolResultSchema<Output>>>;
