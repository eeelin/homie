import type { AgentConfig } from "#schema/agent/config.js";
import { mockProvider } from "./mock/index.js";
import { createOpenAiProvider } from "./openai/index.js";
import type { ModelProvider } from "./provider-types.js";

export type { ModelContext, ModelMessage, ModelProvider, ModelTurn, ToolCall, ToolDescriptor, ToolObservation, ToolTurn } from "./provider-types.js";

export async function createModelProvider(config: AgentConfig, reauthorize = false): Promise<ModelProvider> {
  if (reauthorize && config.auth.type !== "chatgpt-oauth") {
    throw new Error("--reauthorize requires auth.type chatgpt-oauth.");
  }
  return config.provider === "mock" ? mockProvider : createOpenAiProvider(config, reauthorize);
}
