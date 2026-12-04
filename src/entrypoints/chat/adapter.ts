import type { AgentEvent } from "../../core/event.js";
import type { DeliveryIntent } from "../../runtime/delivery/outbox.js";

export interface ChatAdapter {
  verifyAndMap(body: string, headers: Readonly<Record<string, string>>): Promise<AgentEvent | null>;
  deliver(intent: DeliveryIntent, signal: AbortSignal): Promise<void>;
}
