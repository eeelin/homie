import { Type, type Static } from "@sinclair/typebox";
import { JsonSchema } from "#schema/shared/json.js";
import { ModelMessageSchema } from "./message.js";
import { ToolDescriptorSchema } from "./tool.js";

export const ModelContextSchema = Type.Object({
  instructions: Type.Array(Type.String()),
  history: Type.Array(ModelMessageSchema),
  data: Type.Array(JsonSchema),
  tools: Type.Array(ToolDescriptorSchema),
}, { additionalProperties: false });

type Context = Static<typeof ModelContextSchema>;
export type ModelContext = { [Key in keyof Context]: Readonly<Context[Key]> };
