import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadAgentConfig } from "#agent/config.js";
import { createModelProvider } from "#agent/model-provider/index.js";
import { channels } from "#channels/index.js";
import type { RunTrace } from "#schema/agent/run-trace.js";
import type { GatewayConnection, StartupEvent } from "#schema/gateway/runtime.js";
import { createChatApi } from "./api/chat.js";
import type { ChatOperations } from "./chat-session.js";
import { composeChat } from "./composition.js";
import { TurnQueue } from "./turn-queue.js";
import { ChannelHost } from "./channels.js";
import { lockGateway, profile } from "./profile.js";

function notify(event: StartupEvent) {
  process.send?.(event);
}

async function run() {
  const { home, runtime, config: defaultConfig } = profile();
  const unlock = await lockGateway();
  const config = await loadAgentConfig(process.argv[2] ?? defaultConfig);
  const trace = new AsyncLocalStorage<RunTrace[]>();
  const turns = new TurnQueue();
  const host = new ChannelHost(turns);
  let chat: ChatOperations | undefined;
  const status = {
    channels: host.statuses,
    get starting() { return !chat; },
    pid: process.pid,
    label: `${config.provider}/${config.model}`,
  };
  const token = randomBytes(32).toString("base64url");
  let closing: Promise<void> | undefined;
  function stop() {
    return closing ??= (async () => {
      const closed = once(server, "close");
      server.close();
      await host.stop();
      await rm(runtime, { force: true });
      await unlock();
      // A pending OAuth listener can outlive the control API. Flush the stop reply first.
      if (!chat) void closed.then(() => process.exit(0));
    })();
  }
  const server = createChatApi({ turns, getChat: () => chat, token, status, trace, stop });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Unable to start Gateway.");
  const connection: GatewayConnection = { port: address.port, token, pid: process.pid };
  const temporary = join(home, `gateway-${process.pid}.tmp`);
  await writeFile(temporary, JSON.stringify(connection), { flag: "wx", mode: 0o600 });
  await rename(temporary, runtime);
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  // Publish the control API before waiting for interactive sign-in.
  process.once("disconnect", stop);
  if (process.send && !process.connected) return stop();
  try {
    const model = await createModelProvider(config, {
      directory: home,
      reauthorize: process.argv[3] === "--reauthorize",
      authorize: url => notify({ kind: "authorize", url }),
    });
    if (closing) return;
    for (const channel of channels) {
      host.start(channel, home, composeChat(model, { memberId: `channel:${channel.id}` }));
    }
    chat = composeChat(model, { trace: event => trace.getStore()?.push(event) });
  } catch (error) {
    if (closing) return;
    await rm(runtime, { force: true });
    throw error;
  }
  process.off("disconnect", stop);
  notify({ kind: "ready", status });
  process.disconnect?.();
}

// A failed startup must never leave a detached listener behind.
run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Gateway startup failed.";
  if (process.connected) process.send?.({ kind: "error", message } satisfies StartupEvent, () => process.exit(1));
  else process.exit(1);
});
