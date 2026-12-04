import type { AgentEvent } from "../../contracts/event.js";

export interface Inbox {
  enqueue(event: AgentEvent): Promise<"accepted" | "duplicate">;
}
