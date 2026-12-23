import type { Channel } from "#channels/channel.js";
import type { ChannelStatus } from "#schema/channels/status.js";
import type { ChatOperations } from "./chat-session.js";
import type { TurnQueue } from "./turn-queue.js";

export class ChannelHost {
  readonly statuses: Record<string, ChannelStatus> = {};
  private readonly controller = new AbortController();
  private readonly tasks: Promise<void>[] = [];

  constructor(private readonly turns: TurnQueue) {}

  start(channel: Channel, home: string, session: ChatOperations) {
    const status = (value: ChannelStatus) => { this.statuses[channel.id] = value; };
    status("connecting");
    const task = channel.run(home, {
      receive: (text, signal) => this.turns.run(async () => {
        signal.throwIfAborted();
        if (text === "/reset") {
          session.reset();
          return "Conversation cleared.";
        }
        return (await session.send({ text }, signal)).text;
      }),
    }, this.controller.signal, status);
    this.tasks.push(task.catch(() => {
      if (!this.controller.signal.aborted) status("failed");
    }));
  }

  async stop() {
    this.controller.abort();
    await Promise.all(this.tasks);
  }
}
