import type { Json } from "../../contracts/json.js";
import type { ModelContext } from "../model/provider.js";
import type { Run } from "../run/contract.js";

export interface ToolObservation {
  callId: string;
  value: Json;
}

export interface ContextBuilder {
  build(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<Omit<ModelContext, "tools">>;
}
