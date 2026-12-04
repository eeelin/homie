import type { AgentEvent } from "../../agent/events.js";
import type { DeliveryIntent } from "../../agent/delivery.js";

export interface ChatAdapter {
  verifyAndMap(body: string, headers: Readonly<Record<string, string>>): Promise<AgentEvent | null>;
  deliver(intent: DeliveryIntent, signal: AbortSignal): Promise<void>;
}
