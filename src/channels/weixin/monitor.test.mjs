import assert from "node:assert/strict";
import { test } from "node:test";
import { directMessage } from "#channels/weixin/monitor.js";
import { trustedOrigin } from "#channels/weixin/ilink.js";

const account = { bot: "bot", owner: "one" };
const raw = {
  message_type: 1, message_id: "123", from_user_id: "one", to_user_id: "bot",
  context_token: "ctx", item_list: [{ type: 1, text_item: { text: " Hello " } }],
};

test("only complete, routable private text from the bound owner enters chat", () => {
  assert.equal(directMessage(account, raw).text, "Hello");
  for (const change of [
    { group_id: "family" }, { from_user_id: "two" }, { to_user_id: "another" },
    { message_type: 2 }, { context_token: "" }, { message_state: 1 }, { message_id: undefined },
    { item_list: [{ type: 1, text_item: { text: "x".repeat(16385) } }] },
  ]) assert.equal(directMessage(account, { ...raw, ...change }), undefined);
});

test("binding redirects require HTTPS Weixin origins without credentials or custom ports", () => {
  assert.equal(trustedOrigin("https://ilinkai.weixin.qq.com/"), "https://ilinkai.weixin.qq.com");
  for (const url of ["http://a.weixin.qq.com", "https://a.weixin.qq.com.invalid",
    "https://evil@a.weixin.qq.com", "https://a.weixin.qq.com:8443", "https://a.weixin.qq.com/path"]) {
    assert.throws(() => trustedOrigin(url));
  }
});
