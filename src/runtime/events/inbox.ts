import type { AgentEvent } from "../../core/event.js";

export interface Inbox {
  enqueue(event: AgentEvent): Promise<"accepted" | "duplicate">;
}
