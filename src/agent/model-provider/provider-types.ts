import type { ModelContext, ModelTurn } from "#schema/agent/protocol/index.js";

export interface ModelProvider {
  next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn>;
}
