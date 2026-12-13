import { Type, type Static } from "@sinclair/typebox";

export const OpenAiConfigSchema = Type.Object({
  provider: Type.Literal("openai"),
  model: Type.String({ pattern: "\\S" }),
  auth: Type.Union([
    Type.Object({ type: Type.Literal("chatgpt-oauth") }, { additionalProperties: false }),
    Type.Object({
      type: Type.Literal("api-key"),
      env: Type.String({ pattern: "^[a-zA-Z_][a-zA-Z0-9_]*$" }),
      endpoint: Type.Optional(Type.String({ pattern: "\\S" })),
    }, { additionalProperties: false }),
  ]),
}, { additionalProperties: false });

export type OpenAiConfig = Static<typeof OpenAiConfigSchema>;
