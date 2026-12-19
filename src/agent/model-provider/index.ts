import type { AgentConfig } from "#schema/agent/config.js";
import { mockProvider } from "./mock/index.js";
import { createOpenAiProvider } from "./openai/index.js";
import type { ModelProvider, ProviderStartup } from "./provider-types.js";

export type { ModelProvider } from "./provider-types.js";

export async function createModelProvider(config: AgentConfig, startup: ProviderStartup): Promise<ModelProvider> {
  if (startup.reauthorize && config.auth.type !== "chatgpt-oauth") {
    throw new Error("--reauthorize requires auth.type chatgpt-oauth.");
  }
  return config.provider === "mock" ? mockProvider : createOpenAiProvider(config, startup);
}
