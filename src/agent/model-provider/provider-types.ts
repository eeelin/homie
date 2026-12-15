import type { ModelContext, ModelTurn } from "#schema/agent/model-provider/protocol.js";

export interface ModelProvider {
  next(context: ModelContext, signal: AbortSignal): Promise<ModelTurn>;
}
