import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { login } from "#channels/weixin/login.js";
import { monitor } from "#channels/weixin/monitor.js";
import { readAccount } from "#channels/weixin/account.js";

test("self binding follows a trusted redirect and submits the PIN only on the status poll", async t => {
  const urls = [];
  const responses = [
    { qrcode: "code+1", qrcode_img_content: "QR" },
    { status: "scaned_but_redirect", redirect_host: "alt.weixin.qq.com" },
    { status: "confirmed_but_need_verifycode" },
    { status: "confirmed", bot_token: "test", ilink_bot_id: "bot", ilink_user_id: "user" },
  ];
  t.mock.method(globalThis, "fetch", async (input, options) => {
    assert.equal(options.headers.has("Authorization"), false);
    urls.push(new URL(input));
    return Response.json(responses.shift());
  });
  const binding = await login({ display: text => assert.equal(text, "QR"), pin: async () => "1234" });
  assert.equal(binding.origin, "https://alt.weixin.qq.com");
  assert.equal(urls[2].origin, binding.origin);
  assert.equal(urls[2].searchParams.has("verify_code"), false);
  assert.equal(urls[3].searchParams.get("verify_code"), "1234");
  assert.equal(urls[3].searchParams.get("qrcode"), "code+1");
});

test("delivery retry reuses the reply, preserves 64-bit IDs and stops on an expired grant", async t => {
  const home = await mkdtemp(join(tmpdir(), "homie-monitor-"));
  t.after(() => rm(home, { force: true, recursive: true }));
  const account = { bot: "b", owner: "o", token: "test", origin: "https://ilinkai.weixin.qq.com", cursor: "", recent: [] };
  const sent = [];
  const states = [];
  let calls = 0;
  const inbound = id => `{"from_user_id":"o","message_type":1,"message_id":${id},"context_token":"ctx",
    "item_list":[{"type":1,"text_item":{"text":"Hi"}}]}`;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    if (url.endsWith("/getupdates")) {
      if (body.get_updates_buf) return Response.json({ errcode: -14 });
      return new Response(`{"msgs":[${inbound("9007199254740992")},${inbound("9007199254740993")}],"get_updates_buf":"next"}`);
    }
    sent.push(body.msg);
    return Response.json({ ret: sent.length === 1 ? 1 : 0 });
  });
  await monitor(home, account, { receive: async () => "reply-" + ++calls }, AbortSignal.timeout(5000), s => states.push(s));
  assert.equal(calls, 2);
  assert.equal(sent.length, 3);
  assert.deepEqual(sent[0], sent[1]);
  assert.notEqual(sent[1].client_id, sent[2].client_id);
  assert.ok(states.includes("retrying"));
  assert.equal(states.at(-1), "login-required");
  assert.equal((await readAccount(home)).cursor, "next");
});
