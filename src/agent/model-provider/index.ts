import type { Json } from "../../shared/json.js";
import type { AgentConfig } from "../../../schema/agent/config.js";
import { mockProvider } from "./mock/index.js";
import { createOpenAiProvider } from "./openai/index.js";

export interface ToolDescriptor {
  name: string;
  inputSchema: Json;
}

export type ToolCall = { id: string; name: string; input: Json };

export interface ModelContext {
  instructions: readonly string[];
  history: readonly { role: "member" | "agent"; text: string }[];
  data: readonly Json[];
  tools: readonly ToolDescriptor[];
}

export type ModelTurn = { kind: "reply"; text: string } | { kind: "tool"; call: ToolCall };

export interface ModelProvider {
  next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn>;
}

export async function createModelProvider(config: AgentConfig, reauthorize = false): Promise<ModelProvider> {
  if (reauthorize && config.auth.type !== "chatgpt-oauth") {
    throw new Error("--reauthorize requires auth.type chatgpt-oauth.");
  }
  return config.provider === "mock" ? mockProvider : createOpenAiProvider(config, reauthorize);
}
