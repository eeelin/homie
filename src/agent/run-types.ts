import type { AgentEvent } from "./events.js";
import type { ReplyTurn, ToolObservation, ToolWaiting } from "#schema/agent/protocol/index.js";

export interface Run {
  id: string;
  event: AgentEvent;
  ownershipToken: string;
  deadlineAt: number;
  modelStepLimit: number;
  toolTimeoutMs?: number;
}

export type RunOutcome =
  | ReplyTurn
  | ToolWaiting
  | { kind: "yield"; checkpointRef: string };

export interface Checkpoints {
  save(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<string>;
}
