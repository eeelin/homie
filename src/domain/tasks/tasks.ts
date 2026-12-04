import type { AccessScope } from "../../contracts/scope.js";

export type TaskState =
  | "pending" | "active" | "waiting_for_member" | "waiting_for_result"
  | "completed" | "canceled";

export interface Task {
  id: string;
  ownerMemberId: string;
  delegationId: string;
  version: number;
  state: TaskState;
  completion: { kind: "confirmation" } | { kind: "record"; definitionId: string };
  progress: string;
}

export interface Tasks {
  read(scope: AccessScope, taskId: string): Promise<Task>;
  complete(scope: AccessScope, request: {
    taskId: string;
    expectedVersion: number;
    operationId: string;
    evidence: { kind: "confirmation"; eventId: string } | { kind: "record"; recordId: string };
  }): Promise<Task>;
}
