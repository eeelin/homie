import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import lockfile from "proper-lockfile";
import { loadAgentConfig } from "#agent/config.js";
import { createModelProvider } from "#agent/model-provider/index.js";
import type { RunTrace } from "#schema/agent/run-trace.js";
import type { GatewayConnection, StartupEvent } from "#schema/gateway/runtime.js";
import { createChatServer } from "./api/chat-server.js";
import { composeChat } from "./composition.js";
import { profile } from "./profile.js";

function notify(event: StartupEvent) {
  process.send?.(event);
}

async function run() {
  const { home, runtime, config: defaultConfig } = profile();
  // OAuth locks the profile directory. Keep the service lock on a distinct resource.
  const unlock = await lockfile.lock(runtime, { realpath: false, lockfilePath: join(home, "gateway.lock") }).catch(error => {
    if (error.code === "ELOCKED") throw new Error("Gateway already running or starting. After a crash retry in 10 seconds.");
    throw error;
  });
  const config = await loadAgentConfig(process.argv[2] ?? defaultConfig);
  const model = await createModelProvider(config, {
    directory: home,
    reauthorize: process.argv[3] === "--reauthorize",
    authorize: url => notify({ kind: "authorize", url }),
  });
  const trace = new AsyncLocalStorage<RunTrace[]>();
  const chat = composeChat(model, { trace: event => trace.getStore()?.push(event) });
  const status = { pid: process.pid, label: `${config.provider}/${config.model}` };
  const token = randomBytes(32).toString("base64url");
  let closing: Promise<void> | undefined;
  function stop() {
    return closing ??= (async () => {
      server.close();
      await rm(runtime, { force: true });
      await unlock();
    })();
  }
  const server = createChatServer({ chat, token, status, trace, stop });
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
  notify({ kind: "ready", status });
  process.disconnect?.();
}

// A failed startup must never leave a detached listener behind.
run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Gateway startup failed.";
  if (process.connected) process.send?.({ kind: "error", message } satisfies StartupEvent, () => process.exit(1));
  else process.exit(1);
});
