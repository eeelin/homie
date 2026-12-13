import { randomUUID } from "node:crypto";
import type { ModelContext } from "../agent/model-provider/index.js";
import type { AgentLoop } from "../agent/agent-loop.js";
import type { ChatMessage, ChatReply } from "../../schema/agent/api/chat.js";

export interface ChatOperations {
  send(message: ChatMessage): Promise<ChatReply>;
  reset(): void;
}

export class ChatSession {
  readonly history: ModelContext["history"][number][] = [];
  private readonly sessionId = randomUUID();

  async send(loop: AgentLoop, { text }: ChatMessage): Promise<ChatReply> {
    const id = randomUUID();
    const timeout = 30_000;
    this.history.push({ role: "member", text });
    try {
      const outcome = await loop.execute({
        id,
        ownershipToken: id,
        deadlineAt: Date.now() + timeout,
        modelStepLimit: 1,
        event: {
          id, sourceKey: id, sessionId: this.sessionId,
          scope: { householdId: "local", actor: { kind: "member", memberId: "local" }, audience: { kind: "private", memberId: "local" } },
          payload: { kind: "message", text },
        },
      }, AbortSignal.timeout(timeout));
      if (outcome.kind !== "reply") throw new Error("The chat session expected a text reply.");
      this.history.push({ role: "agent", text: outcome.text });
      return { text: outcome.text };
    } catch (error) {
      this.history.pop();
      throw error;
    }
  }

  reset(): void {
    this.history.length = 0;
  }
}
