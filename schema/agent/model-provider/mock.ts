import { Type } from "@sinclair/typebox";

export const MockConfigSchema = Type.Object({
  provider: Type.Literal("mock"),
  model: Type.Literal("echo"),
  auth: Type.Object({ type: Type.Literal("none") }, { additionalProperties: false }),
}, { additionalProperties: false });
