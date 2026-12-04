import type { AccessScope } from "../../contracts/scope.js";

export interface MemoryEntry {
  id: string;
  version: number;
  kind: "instruction" | "inference";
  sourceEventIds: readonly string[];
  text: string;
}

export interface Memory {
  listForContext(scope: AccessScope, sessionId: string): Promise<readonly MemoryEntry[]>;
  write(scope: AccessScope, change: {
    operationId: string;
    text: string;
    kind: MemoryEntry["kind"];
    sourceEventIds: readonly string[];
    replaces?: { id: string; expectedVersion: number };
  }): Promise<MemoryEntry>;
}
