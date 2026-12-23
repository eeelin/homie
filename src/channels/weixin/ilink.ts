import { randomBytes } from "node:crypto";
import { Value } from "@sinclair/typebox/value";
import type { Static, TSchema } from "@sinclair/typebox";
import {
  BindRequestSchema, LoginSchema, PollSchema, QrSchema, ReplySchema, ResultSchema, UpdatesSchema,
} from "#schema/channels/weixin/protocol.js";
import type { WeixinAccount } from "#schema/channels/weixin/account.js";

export const loginOrigin = "https://ilinkai.weixin.qq.com";
// iLink expects the compatible plugin generation before the host suffix.
const base_info = { channel_version: "2.4.10/homie", bot_agent: "Homie" };
export class LoginRequired extends Error {}

export function trustedOrigin(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.port || url.username || url.password ||
      !url.hostname.endsWith(".weixin.qq.com") || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Invalid Weixin API origin.");
  }
  return url.origin;
}

async function call<T extends TSchema>(schema: T, origin: string, path: string, signal: AbortSignal,
  body?: unknown, token?: string): Promise<Static<T>> {
  const headers = new Headers({ "iLink-App-Id": "bot", "iLink-App-ClientVersion": String(0x02040a) });
  if (body) {
    headers.set("Content-Type", "application/json");
    headers.set("AuthorizationType", "ilink_bot_token");
    headers.set("X-WECHAT-UIN", Buffer.from(String(randomBytes(4).readUInt32BE())).toString("base64"));
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${trustedOrigin(origin)}/ilink/bot/${path}`, {
    headers, signal, redirect: "error", ...(body !== undefined && { method: "POST", body: JSON.stringify(body) }),
  });
  if (response.status === 401) throw new LoginRequired();
  if (!response.ok) throw new Error(`Weixin HTTP ${response.status}.`);
  // Preserve 64-bit message IDs before JavaScript rounds them.
  const result: unknown = JSON.parse(await response.text(), (key: string, value: unknown, context?: { source?: string }) =>
    key === "message_id" && typeof value === "number" ? context?.source : value);
  if (!Value.Check(ResultSchema, result)) throw new Error("Invalid Weixin response.");
  if (result.ret === -14 || result.errcode === -14) throw new LoginRequired();
  if (result.ret || result.errcode || !Value.Check(schema, result)) throw new Error("Weixin request rejected.");
  return result;
}

export function requestQr(signal: AbortSignal) {
  return call(QrSchema, loginOrigin, "get_bot_qrcode?bot_type=3", signal,
    Value.Encode(BindRequestSchema, { local_token_list: [] }));
}

export function pollLogin(origin: string, query: URLSearchParams, signal: AbortSignal) {
  return call(LoginSchema, origin, `get_qrcode_status?${query}`, signal);
}

export function poll(account: WeixinAccount, signal: AbortSignal) {
  return call(UpdatesSchema, account.origin, "getupdates", signal,
    Value.Encode(PollSchema, { base_info, get_updates_buf: account.cursor }), account.token);
}

export function reply(account: WeixinAccount, context: string, id: string, text: string, signal: AbortSignal) {
  return call(ResultSchema, account.origin, "sendmessage", signal, Value.Encode(ReplySchema, {
    base_info,
    msg: {
      from_user_id: "", to_user_id: account.owner, client_id: id, message_type: 2, message_state: 2,
      context_token: context, item_list: [{ type: 1, text_item: { text } }],
    },
  }), account.token);
}
