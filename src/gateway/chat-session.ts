import { randomUUID } from "node:crypto";
import type { AccessScope } from "#access/scope.js";
import type { AgentLoop } from "#agent/agent-loop.js";
import type { ModelMessage } from "#schema/agent/protocol/index.js";
import type { ChatMessage, ChatReply } from "#schema/agent/api/chat.js";

export interface ChatOperations {
  send(message: ChatMessage, signal?: AbortSignal): Promise<ChatReply>;
  reset(): void;
}

export class ChatSession {
  private readonly messages: ModelMessage[] = [];
  private readonly sessionId = randomUUID();

  constructor(private readonly memberId = "local") {}

  get history(): readonly ModelMessage[] {
    return this.messages;
  }

  async send(loop: AgentLoop, { text }: ChatMessage, signal?: AbortSignal): Promise<ChatReply> {
    const eventId = randomUUID();
    const timeout = 30_000;
    const scope: AccessScope = {
      householdId: "local",
      actor: { kind: "member", memberId: this.memberId },
      audience: { kind: "private", memberId: this.memberId },
    };
    const deadline = AbortSignal.timeout(timeout);
    const outcome = await loop.execute({
      id: randomUUID(),
      ownershipToken: randomUUID(),
      deadlineAt: Date.now() + timeout,
      modelStepLimit: 4,
      event: {
        id: eventId, sourceKey: eventId, sessionId: this.sessionId, scope,
        payload: { kind: "message", text },
      },
    }, signal ? AbortSignal.any([signal, deadline]) : deadline);
    if (outcome.kind !== "reply") throw new Error("The chat session expected a text reply.");
    this.messages.push({ role: "member", text }, { role: "agent", text: outcome.text });
    return { text: outcome.text };
  }

  reset(): void {
    this.messages.length = 0;
  }
}
