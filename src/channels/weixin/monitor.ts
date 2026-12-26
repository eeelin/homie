import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Value } from "@sinclair/typebox/value";
import { ChatMessageSchema } from "#schema/agent/api/chat.js";
import { DirectTextSchema } from "#schema/channels/weixin/protocol.js";
import type { ChannelStatus } from "#schema/channels/status.js";
import type { WeixinAccount } from "#schema/channels/weixin/account.js";
import type { PrivateTextChannel } from "../chat.js";
import { saveAccount } from "./account.js";
import { LoginRequired, poll, reply } from "./ilink.js";

export function directMessage(account: WeixinAccount, raw: unknown) {
  if (!Value.Check(DirectTextSchema, raw) || raw.from_user_id !== account.owner ||
      (raw.to_user_id && raw.to_user_id !== account.bot)) return;
  const source = raw.message_id && raw.message_id !== "0" ? String(raw.message_id) : raw.client_id;
  if (!source) return;
  const text = raw.item_list.map(item => item.text_item.text).join("\n").trim();
  if (!Value.Check(ChatMessageSchema, { text })) return;
  const id = createHash("sha256").update(JSON.stringify([account.bot, account.owner, source])).digest("hex");
  return { id, text, context: raw.context_token };
}

export async function monitor(home: string, account: WeixinAccount, channel: PrivateTextChannel,
  signal: AbortSignal, status: (value: ChannelStatus) => void) {
  let timeout = 40_000;
  async function retry<T>(operation: () => Promise<T>): Promise<T> {
    let backoff = 1000;
    while (true) {
      signal.throwIfAborted();
      try {
        const result = await operation();
        status("polling");
        return result;
      } catch (error) {
        if (error instanceof LoginRequired || signal.aborted) throw error;
        status("retrying");
        await delay(backoff, undefined, { signal });
        backoff = Math.min(backoff * 2, 30_000);
      }
    }
  }

  try {
    status("connecting");
    while (!signal.aborted) {
      const updates = await retry(async () => {
        const timer = AbortSignal.timeout(timeout);
        try {
          return await poll(account, AbortSignal.any([signal, timer]));
        } catch (error) {
          if (!timer.aborted) throw error;
          return undefined;
        }
      });
      if (!updates) continue;
      if (updates.longpolling_timeout_ms) {
        timeout = Math.min(90_000, Math.max(10_000, updates.longpolling_timeout_ms + 5000));
      }
      for (const raw of updates.msgs ?? []) {
        signal.throwIfAborted();
        const message = directMessage(account, raw);
        if (!message || account.recent.includes(message.id)) continue;
        const text = await channel.receive(message.text, signal)
          .catch(() => "Homie could not complete this request. Please try again.");
        // Reuse the same response and client ID on delivery retries.
        await retry(() => reply(account, message.context, message.id, text,
          AbortSignal.any([signal, AbortSignal.timeout(15_000)])));
        account.recent = [...account.recent, message.id].slice(-128);
        await saveAccount(home, account);
      }
      if (updates.get_updates_buf && updates.get_updates_buf !== account.cursor) {
        account.cursor = updates.get_updates_buf;
        await saveAccount(home, account);
      }
      await delay(250, undefined, { signal });
    }
  } catch (error) {
    if (!signal.aborted) status(error instanceof LoginRequired ? "login-required" : "storage-error");
  }
}
