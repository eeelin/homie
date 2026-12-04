import type { Json } from "../../core/json.js";
import type { AccessScope } from "../../core/scope.js";

export interface ApprovalRequest {
  id: string;
  scope: AccessScope;
  approverMemberId: string;
  expiresAt: string;
  action: { tool: string; input: Json };
  preconditions: readonly { resourceId: string; version: number }[];
}

export interface Approvals {
  request(request: ApprovalRequest): Promise<void>;
  respond(scope: AccessScope, approvalId: string, decision: "approve" | "reject"): Promise<void>;
}
