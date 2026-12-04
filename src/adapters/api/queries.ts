import type { AccessScope } from "../../contexts/access/scope.js";
import type { PointsLedger } from "../../contexts/points/ledger.js";

export class HouseholdQueries {
  constructor(private readonly ledger: Pick<PointsLedger, "readBalance">) {}

  readPoints(scope: AccessScope, memberId: string): Promise<number> {
    return this.ledger.readBalance(scope, memberId);
  }
}
