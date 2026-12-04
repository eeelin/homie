import type { AccessScope } from "../../contexts/access/scope.js";
import type { RecordLedger } from "../../contexts/records/ledger.js";

export class HouseholdQueries {
  constructor(private readonly ledger: Pick<RecordLedger, "readBalance">) {}

  readRecordBalance(scope: AccessScope, stream: { definitionId: string; subjectId: string }): Promise<number> {
    return this.ledger.readBalance(scope, stream);
  }
}
