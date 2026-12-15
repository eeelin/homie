import type { Json } from "#schema/shared/json.js";
import type { AccessScope } from "#access/scope.js";

export interface RecordDefinition {
  id: string;
  version: number;
  schema: Json;
}

export interface Records {
  proposeDefinition(scope: AccessScope, definition: RecordDefinition): Promise<string>;
  read(scope: AccessScope, recordId: string): Promise<Json>;
}
