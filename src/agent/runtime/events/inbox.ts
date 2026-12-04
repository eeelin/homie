import type { AgentEvent } from "../../event.js";

export interface Inbox {
  enqueue(event: AgentEvent): Promise<"accepted" | "duplicate">;
}
