import type { Json } from "../../contracts/json.js";
import type { AccessScope } from "../../contracts/scope.js";

export interface RecordDefinition {
  id: string;
  version: number;
  schema: Json;
}

export interface Records {
  proposeDefinition(scope: AccessScope, definition: RecordDefinition): Promise<string>;
  read(scope: AccessScope, recordId: string): Promise<Json>;
  appendPoints(scope: AccessScope, entry: {
    memberId: string;
    delta: number;
    sourceEventId: string;
    operationId: string;
    correctsEntryId?: string;
  }): Promise<{ entryId: string; balance: number }>;
  readBalance(scope: AccessScope, memberId: string): Promise<number>;
}
