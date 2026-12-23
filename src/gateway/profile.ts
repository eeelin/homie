import { constants } from "node:fs";
import { copyFile, lstat, mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import lockfile from "proper-lockfile";
import { Value } from "@sinclair/typebox/value";
import { GatewayConnectionSchema, type GatewayConnection } from "#schema/gateway/runtime.js";

export function profile() {
  const home = process.env.HOMIE_HOME || join(homedir(), ".config", "homie");
  if (!isAbsolute(home)) throw new Error("HOMIE_HOME must be an absolute path.");
  return { home, config: join(home, "agent.json"), runtime: join(home, "gateway.json") };
}

// OAuth locks the profile directory. Keep the service lock on a distinct resource.
function serviceLock() {
  const { home, runtime } = profile();
  return { runtime, options: { realpath: false, lockfilePath: join(home, "gateway.lock") } };
}

export function isGatewayLocked() {
  const { runtime, options } = serviceLock();
  return lockfile.check(runtime, options);
}

export async function lockGateway() {
  const { runtime, options } = serviceLock();
  try {
    return await lockfile.lock(runtime, options);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ELOCKED") {
      throw new Error("Gateway already running or starting. Check homie gateway status. Use homie gateway stop to cancel startup.");
    }
    throw error;
  }
}

async function checkDirectory(home: string) {
  const info = await lstat(home);
  if (!info.isDirectory() || (process.getuid && (info.uid !== process.getuid() || (info.mode & 0o077)))) {
    throw new Error(`Expected an owner-only Homie directory (0700) at ${home}.`);
  }
}

export async function initialize() {
  const { home, config } = profile();
  await mkdir(home, { recursive: true, mode: 0o700 });
  await checkDirectory(home);
  try {
    await copyFile(new URL("../../../agent.json", import.meta.url), config, constants.COPYFILE_EXCL);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return config;
}

export async function readConnection(): Promise<GatewayConnection | undefined> {
  const { home, runtime } = profile();
  try {
    await checkDirectory(home);
    const data: unknown = JSON.parse(await readFile(runtime, "utf8"));
    if (!Value.Check(GatewayConnectionSchema, data)) throw new Error("Invalid Gateway connection file.");
    // A crashed service may leave a port that another process has since reused.
    process.kill(data.pid, 0);
    return data;
  } catch (error) {
    if (["ENOENT", "ESRCH"].includes((error as NodeJS.ErrnoException).code ?? "")) return undefined;
    throw error;
  }
}
