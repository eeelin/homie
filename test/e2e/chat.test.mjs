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
