import type { AccessScope } from "../access/scope.js";

export interface PointsLedger {
  appendPoints(scope: AccessScope, entry: {
    memberId: string;
    delta: number;
    sourceEventId: string;
    operationId: string;
    correctsEntryId?: string;
  }): Promise<{ entryId: string; balance: number }>;
  readBalance(scope: AccessScope, memberId: string): Promise<number>;
}
