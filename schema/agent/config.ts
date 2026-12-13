import { Type, type Static } from "@sinclair/typebox";
import { MockConfigSchema } from "./model-provider/mock.js";
import { OpenAiConfigSchema } from "./model-provider/openai.js";

export const AgentConfigSchema = Type.Union([MockConfigSchema, OpenAiConfigSchema]);
export type AgentConfig = Static<typeof AgentConfigSchema>;
