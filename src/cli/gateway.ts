import { fork } from "node:child_process";
import { resolve } from "node:path";
import { Value } from "@sinclair/typebox/value";
import { initialize, isGatewayLocked, readConnection } from "#gateway/profile.js";
import { GatewayStatusSchema, StartupEventSchema, type GatewayConnection, type GatewayStatus } from "#schema/gateway/runtime.js";

export function request(connection: GatewayConnection, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${connection.token}`);
  return fetch(`http://127.0.0.1:${connection.port}${path}`, {
    signal: AbortSignal.timeout(3000), ...init, headers, redirect: "error",
  });
}

export async function connect() {
  const connection = await readConnection();
  if (!connection) return;
  const response = await request(connection, "/gateway").catch((error: unknown) => {
    if ((error as { cause?: NodeJS.ErrnoException }).cause?.code === "ECONNREFUSED") return;
    throw error;
  });
  if (!response) return;
  if (!response.ok) throw new Error(`Gateway status failed (HTTP ${response.status}).`);
  const status: unknown = await response.json();
  if (!Value.Check(GatewayStatusSchema, status) || status.pid !== connection.pid) throw new Error("Invalid Gateway status.");
  return { connection, status };
}

async function start(config: string, reauthorize: boolean): Promise<GatewayStatus> {
  const args = [resolve(config), ...(reauthorize ? ["--reauthorize"] : [])];
  const child = fork(new URL(import.meta.resolve("#gateway/index.js")), args, {
    detached: true, stdio: "ignore", execArgv: [],
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("Gateway startup timed out."));
    }, 210_000);
    child.once("error", error => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", code => {
      clearTimeout(timer);
      reject(new Error(code === 0 ? "Gateway startup cancelled." : "Gateway exited during startup."));
    });
    child.on("message", event => {
      if (!Value.Check(StartupEventSchema, event)) return;
      if (event.kind === "authorize") {
        console.log(`Continue with ChatGPT in your browser:\n${event.url}`);
        return;
      }
      clearTimeout(timer);
      if (event.kind === "error") return reject(new Error(event.message));
      child.unref();
      resolve(event.status);
    });
  });
}

export async function gateway(action: string, config: string | undefined, reauthorize: boolean) {
  if (action === "start") {
    const defaults = await initialize();
    const status = await start(config ?? defaults, reauthorize);
    console.log(`Gateway started (${status.label}, PID ${status.pid}).`);
    return;
  }
  const api = await connect();
  if (!api) {
    if (await isGatewayLocked()) {
      throw new Error("Gateway locked but unreachable. Check for pending sign-in or retry after 10 seconds if it crashed.");
    }
    console.log("Gateway stopped.");
    return;
  }
  if (action === "stop") {
    const response = await request(api.connection, "/gateway", { method: "DELETE" });
    if (response.status === 409) throw new Error("Gateway busy. Retry after the current message.");
    if (response.status !== 204) throw new Error(`Gateway stop failed (HTTP ${response.status}).`);
    console.log("Gateway stopped.");
    return;
  }
  const state = api.status.starting ? "starting" : "running";
  console.log(`Gateway ${state} (${api.status.label}, PID ${api.status.pid}).`);
}
