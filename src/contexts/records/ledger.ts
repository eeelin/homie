import type { AccessScope } from "../access/scope.js";

export interface RecordLedger {
  appendAdjustment(scope: AccessScope, entry: {
    definitionId: string;
    subjectId: string;
    delta: number;
    sourceEventId: string;
    operationId: string;
    correctsEntryId?: string;
  }): Promise<{ entryId: string; balance: number }>;
  readBalance(scope: AccessScope, stream: { definitionId: string; subjectId: string }): Promise<number>;
}
