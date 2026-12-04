import type { AccessScope } from "../../contracts/scope.js";
import type { Records } from "../../domain/records/records.js";

export class HouseholdQueries {
  constructor(private readonly records: Pick<Records, "readBalance">) {}

  readPoints(scope: AccessScope, memberId: string): Promise<number> {
    return this.records.readBalance(scope, memberId);
  }
}
