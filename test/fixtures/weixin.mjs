// Run in the installed CLI and its forked Gateway. Loopback REST stays real.
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const http = globalThis.fetch;
const record = event => appendFileSync(join(process.env.HOMIE_HOME, "transport.log"), JSON.stringify(event) + "\n");
const message = (id, text) => ({
  from_user_id: "owner", to_user_id: "bot", message_id: id, message_type: 1, context_token: "ctx-" + id,
  item_list: [{ type: 1, text_item: { text } }],
});
let first = true;
globalThis.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.hostname === "127.0.0.1") return http(input, options);
  if (url.origin !== "https://ilinkai.weixin.qq.com") throw new Error("Unexpected external request.");
  const body = options.body ? JSON.parse(options.body) : {};
  if (url.pathname.endsWith("/get_bot_qrcode")) {
    if (url.searchParams.get("bot_type") !== "3" || options.method !== "POST") throw new Error();
    return Response.json({ qrcode: "synthetic", qrcode_img_content: "test" });
  }
  if (url.pathname.endsWith("/get_qrcode_status")) {
    if (url.searchParams.get("qrcode") !== "synthetic") throw new Error();
    return Response.json({ status: "confirmed", bot_token: "fixture", ilink_bot_id: "bot", ilink_user_id: "owner" });
  }
  if (options.headers.get("Authorization") !== "Bearer fixture" || !body.base_info) throw new Error();
  if (url.pathname.endsWith("/getupdates")) {
    const cursor = body.get_updates_buf;
    record({ cursor });
    if (cursor === "") {
      return Response.json({ get_updates_buf: "one", msgs: [
        { ...message(1, "no"), group_id: "group" },
        { ...message(2, "no"), from_user_id: "stranger" },
        { ...message(3, "no"), message_type: 2 },
        { ...message(4, "no"), item_list: [{ type: 2 }] },
        message(5, "Hello"), message(5, "duplicate"), message(6, "What day is it?"),
        message(7, "/reset"), message(8, "Again"),
      ] });
    }
    if (cursor === "one" && first) {
      first = false;
      return Response.json({ msgs: [message(8, "replay")] });
    }
    await delay(30_000, undefined, { signal: options.signal });
    return Response.json({});
  }
  if (url.pathname.endsWith("/sendmessage")) {
    const msg = body.msg;
    record({ text: msg.item_list[0].text_item.text, to: msg.to_user_id, context: msg.context_token });
    return Response.json({ ret: 0 });
  }
  throw new Error("Unknown Weixin request.");
};
