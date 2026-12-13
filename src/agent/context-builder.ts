import type { ModelContext, ToolObservation } from "./model-provider/index.js";
import type { Run } from "./run-types.js";

export interface ContextBuilder {
  build(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<Omit<ModelContext, "tools">>;
}
