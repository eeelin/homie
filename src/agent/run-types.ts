import type { AgentEvent } from "./events.js";
import type { ReplyTurn, ToolObservation } from "#schema/agent/model-provider/protocol.js";

export interface Run {
  id: string;
  event: AgentEvent;
  ownershipToken: string;
  deadlineAt: number;
  modelStepLimit: number;
}

export type RunOutcome =
  | ReplyTurn
  | { kind: "waiting"; reference: string }
  | { kind: "yield"; checkpointRef: string };

export interface Checkpoints {
  save(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<string>;
}
