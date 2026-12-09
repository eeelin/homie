import type { AccessScope } from "../../access/scope.js";
import type { RecordLedger } from "../../records/ledger.js";

export class HouseholdQueries {
  constructor(private readonly ledger: Pick<RecordLedger, "readBalance">) {}

  readRecordBalance(scope: AccessScope, stream: { definitionId: string; subjectId: string }): Promise<number> {
    return this.ledger.readBalance(scope, stream);
  }
}
