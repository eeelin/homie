import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("terminal chat sends messages and resets the mock session over REST", () => {
  const result = spawnSync(process.execPath, ["dist/src/cli/chat.js"], {
    cwd: root,
    input: "Hello\nRemember me?\n/reset\nStart again\n/exit\nIgnore this\n",
    encoding: "utf8",
    timeout: 10_000,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.deepEqual(result.stdout.trimEnd().split(/\r?\n/), [
    "Homie (mock/echo). Type /exit to quit or /reset to clear history.",
    "Homie> [mock, turn 1] Hello",
    "Homie> [mock, turn 2] Remember me?",
    "Conversation cleared.",
    "Homie> [mock, turn 1] Start again",
  ]);
});

test("terminal chat answers a weekday question and exposes the UTC clock via REST", () => {
  const start = Date.now();
  const result = spawnSync(process.execPath, ["dist/src/cli/chat.js"], {
    cwd: root,
    env: { ...process.env, TZ: "Asia/Shanghai" },
    input: "What day is it?\n/tool get_current_time {}\nHello\n/reset\nHello\n/exit\n",
    encoding: "utf8",
    timeout: 10_000,
  });
  const end = Date.now();
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const [, answer, clock, ...rest] = result.stdout.trimEnd().split(/\r?\n/);
  const format = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "Asia/Shanghai" });
  assert.ok([start, end].some(time => answer === `Homie> Today is ${format.format(time)}.`));
  const { utc } = JSON.parse(clock.slice("Homie> ".length));
  assert.ok(start <= Date.parse(utc) && Date.parse(utc) <= end);
  assert.deepEqual(rest, ["Homie> [mock, turn 3] Hello", "Conversation cleared.", "Homie> [mock, turn 1] Hello"]);
});
