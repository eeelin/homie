import type { ModelProvider } from "#agent/model-provider/index.js";
import { readAccount } from "#channels/weixin/account.js";
import { monitor } from "#channels/weixin/monitor.js";
import type { WeixinStatus } from "#schema/channels/weixin/account.js";
import { composeChat } from "./composition.js";
import type { TurnQueue } from "./turn-queue.js";

export class WeixinChannel {
  status: WeixinStatus = "disabled";
  private readonly controller = new AbortController();
  private task?: Promise<void>;

  async start(home: string, model: ModelProvider, turns: TurnQueue) {
    const account = await readAccount(home).catch(() => {
      this.status = "storage-error";
    });
    if (!account || this.controller.signal.aborted) return;
    const session = composeChat(model, { memberId: "weixin-owner" });
    this.task = monitor(home, account, {
      receive: (text, signal) => turns.run(async () => {
        signal.throwIfAborted();
        if (text === "/reset") {
          session.reset();
          return "Conversation cleared.";
        }
        return (await session.send({ text }, signal)).text;
      }),
    }, this.controller.signal, status => { this.status = status; });
  }

  async stop() {
    this.controller.abort();
    await this.task;
  }
}
