import type { Json } from "#schema/shared/json.js";
import type { ToolCall, ToolDescriptor } from "#schema/agent/model-provider/protocol.js";
import type { Run } from "./run-types.js";

export type ToolResult =
  | { kind: "value"; value: Json }
  | { kind: "waiting"; reference: string };

export interface ToolGateway {
  available(run: Run): Promise<readonly ToolDescriptor[]>;
  execute(run: Run, call: ToolCall, signal: AbortSignal): Promise<ToolResult>;
}
