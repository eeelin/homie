import type { AgentEvent } from "../../contracts/event.js";
import type { ToolObservation } from "../context/builder.js";

export interface Run {
  id: string;
  event: AgentEvent;
  ownershipToken: string;
  deadlineAt: number;
  modelStepLimit: number;
}

export type RunOutcome =
  | { kind: "reply"; text: string }
  | { kind: "waiting"; reference: string }
  | { kind: "yield"; checkpointRef: string };

export interface Checkpoints {
  save(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<string>;
}
