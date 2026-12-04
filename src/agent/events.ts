import type { AccessScope } from "../access/scope.js";

export type EventPayload =
  | { kind: "message"; text: string }
  | { kind: "timer_due"; timerId: string; taskId: string }
  | { kind: "approval_response"; approvalId: string }
  | { kind: "job_result"; jobId: string; taskId: string; resultRef: string }
  | { kind: "continuation"; checkpointRef: string };

export interface AgentEvent {
  id: string;
  sourceKey: string;
  scope: AccessScope;
  sessionId: string;
  payload: EventPayload;
}

export interface Inbox {
  enqueue(event: AgentEvent): Promise<"accepted" | "duplicate">;
}
