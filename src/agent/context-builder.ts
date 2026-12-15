import type { ModelContext, ToolObservation } from "#schema/agent/model-provider/protocol.js";
import type { Run } from "./run-types.js";

export interface ContextBuilder {
  build(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<Omit<ModelContext, "tools">>;
}
