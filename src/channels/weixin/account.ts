import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Value } from "@sinclair/typebox/value";
import { WeixinAccountSchema, type WeixinAccount } from "#schema/channels/weixin/account.js";
import { trustedOrigin } from "./ilink.js";

export async function readAccount(home: string): Promise<WeixinAccount | undefined> {
  const file = join(home, "weixin.json");
  try {
    const stat = await lstat(file);
    if (!stat.isFile() || (process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o077)))) {
      throw new Error();
    }
    const data: unknown = JSON.parse(await readFile(file, "utf8"));
    if (!Value.Check(WeixinAccountSchema, data)) throw new Error();
    trustedOrigin(data.origin);
    return data;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw new Error("Cannot read private Weixin account. Check weixin.json or log in again.");
  }
}

export async function saveAccount(home: string, account: WeixinAccount) {
  if (!Value.Check(WeixinAccountSchema, account)) throw new Error("Invalid Weixin account.");
  const temp = join(home, `.weixin-${randomUUID()}`);
  try {
    await writeFile(temp, JSON.stringify(account), { flag: "wx", mode: 0o600 });
    await rename(temp, join(home, "weixin.json"));
  } finally {
    await rm(temp, { force: true });
  }
}

export function forgetAccount(home: string) {
  return rm(join(home, "weixin.json"), { force: true });
}
