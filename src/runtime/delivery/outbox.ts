import type { AccessScope } from "../../contracts/scope.js";

export interface DeliveryIntent {
  id: string;
  scope: AccessScope;
  text: string;
  notBefore: string;
  expiresAt?: string;
  taskId?: string;
}

export interface DeliveryPolicy {
  evaluate(intent: DeliveryIntent): Promise<"send" | "defer" | "discard">;
}

export interface Dispatcher {
  dispatchNext(now: string): Promise<boolean>;
}
