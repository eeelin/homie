import assert from "node:assert/strict";
import { test } from "node:test";
import { ChannelHost } from "#gateway/channels.js";

test("the host isolates channel status, sessions and shutdown from another adapter's failure", async () => {
  const host = new ChannelHost({ run: operation => operation() });
  const stopped = [];
  const sessions = [];
  for (const id of ["first", "second"]) {
    host.start({
      id,
      async run(home, chat, signal, status) {
        status("polling");
        await chat.receive("hello", signal);
        await new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
        stopped.push(id);
      },
    }, "/profile", {
      async send({ text }) { sessions.push([id, text]); return { text }; },
    });
  }
  host.start({ id: "broken", async run() { throw new Error("offline"); } }, "/profile", {});
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(host.statuses, { first: "polling", second: "polling", broken: "failed" });
  assert.deepEqual(sessions, [["first", "hello"], ["second", "hello"]]);
  await host.stop();
  assert.deepEqual(stopped.sort(), ["first", "second"]);
});
