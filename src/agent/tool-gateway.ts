import type { Json } from "../shared/json.js";
import type { ToolCall, ToolDescriptor } from "./model-provider/provider.js";
import type { Run } from "./run-types.js";

export type ToolResult =
  | { kind: "value"; value: Json }
  | { kind: "waiting"; reference: string };

export interface ToolGateway {
  available(run: Run): Promise<readonly ToolDescriptor[]>;
  execute(run: Run, call: ToolCall, signal: AbortSignal): Promise<ToolResult>;
}
