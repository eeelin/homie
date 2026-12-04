import type { Json } from "../../contracts/json.js";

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
