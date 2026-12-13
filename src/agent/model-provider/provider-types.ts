import type { ToolCall } from "#schema/agent/model-provider/protocol.js";
import type { Json } from "#shared/json.js";

export type { ToolCall };

export interface ToolDescriptor {
  name: string;
  description: string;
  inputSchema: { type: "object"; [key: string]: Json };
}

export interface ToolTurn {
  kind: "tool";
  call: ToolCall;
  text?: string;
  // Opaque state for replay by the issuing provider only.
  continuation?: { provider: string; items: readonly Json[] };
}

export interface ToolObservation {
  role: "tool";
  turn: ToolTurn;
  value: Json;
}

export type ModelMessage = { role: "member" | "agent"; text: string } | ToolObservation;

export interface ModelContext {
  instructions: readonly string[];
  history: readonly ModelMessage[];
  data: readonly Json[];
  tools: readonly ToolDescriptor[];
}

export type ModelTurn = { kind: "reply"; text: string } | ToolTurn;

export interface ModelProvider {
  next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn>;
}
