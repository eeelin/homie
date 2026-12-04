import type { AgentEvent } from "../../agent/event.js";
import type { DeliveryIntent } from "../../agent/runtime/delivery/outbox.js";

export interface ChatAdapter {
  verifyAndMap(body: string, headers: Readonly<Record<string, string>>): Promise<AgentEvent | null>;
  deliver(intent: DeliveryIntent, signal: AbortSignal): Promise<void>;
}
