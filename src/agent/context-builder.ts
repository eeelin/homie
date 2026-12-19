import type { ModelContext, ModelMessage, ToolObservation } from "#schema/agent/protocol/index.js";
import type { Run } from "./run-types.js";

export interface ContextBuilder {
  build(run: Run, observations: readonly ToolObservation[], signal: AbortSignal): Promise<Omit<ModelContext, "tools">>;
}

export class ChatContextBuilder implements ContextBuilder {
  constructor(
    private readonly history: readonly ModelMessage[],
    private readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  ) {}

  async build(run: Run, observations: readonly ToolObservation[]): Promise<Omit<ModelContext, "tools">> {
    const { payload } = run.event;
    if (payload.kind !== "message") throw new Error("Chat requires a message event.");
    return {
      instructions: [
        "You are Homie, a helpful household assistant. Reply in the user's language.",
        "Use get_current_time for the current date, time or weekday. Use the result from this request.",
        `The clock returns UTC. Use ${this.timeZone} unless the user requests another time zone.`,
      ],
      history: [...this.history, { role: "member", text: payload.text }, ...observations],
      data: [],
    };
  }
}
