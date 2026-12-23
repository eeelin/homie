import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { terminal } from "./terminal.mjs";

test("Weixin login, private chat, clock, reset, restart and logout through the CLI", async t => {
  const fixture = new URL("../fixtures/weixin.mjs", import.meta.url);
  const { home, run, cli } = terminal(t, { NODE_OPTIONS: `--import=${fixture.href}` });
  const channels = (...args) => cli("channels", "weixin", ...args);
  const records = () => readFileSync(join(home, "transport.log"), "utf8").trim().split("\n").map(x => JSON.parse(x));
  assert.match(channels("status"), /disabled/);
  const login = channels("login");
  assert.match(login, /Weixin linked/);
  assert.doesNotMatch(login, /fixture/);
  if (process.getuid) assert.equal(statSync(join(home, "weixin.json")).mode & 0o777, 0o600);
  cli("gateway", "start");
  await t.waitFor(() => assert.equal(records().filter(r => r.cursor === "one").length, 2));
  assert.match(channels("status"), /polling/);
  assert.deepEqual(records().filter(r => r.to).map(r => [r.to, r.context]), [
    ["owner", "ctx-5"], ["owner", "ctx-6"], ["owner", "ctx-7"], ["owner", "ctx-8"],
  ]);
  const texts = records().filter(r => r.to).map(r => r.text);
  assert.equal(texts[0], "[mock, turn 1] Hello");
  assert.match(texts[1], /^Today is \w+\.$/);
  assert.deepEqual(texts.slice(2), ["Conversation cleared.", "[mock, turn 1] Again"]);
  assert.match(run(["chat"], "Terminal\n").stdout, /turn 1/);
  assert.notEqual(run(["channels", "weixin", "logout"]).status, 0);
  cli("gateway", "stop");
  assert.match(channels("status"), /linked, Gateway stopped/);
  cli("gateway", "start");
  await t.waitFor(() => assert.equal(records().filter(r => r.cursor === "one").length, 4));
  assert.equal(records().filter(r => r.to).length, 4);
  cli("gateway", "stop");
  channels("logout");
  assert.match(channels("status"), /disabled/);
});
