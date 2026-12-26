import assert from "node:assert/strict";
import { test } from "node:test";
import { TurnQueue } from "#gateway/turn-queue.js";

test("private turns serialize and a failed run releases the next caller", async () => {
  const turns = new TurnQueue();
  const events = [];
  const first = turns.run(async () => {
    events.push("start");
    await new Promise(resolve => setImmediate(resolve));
    events.push("failed");
    throw new Error("failed");
  });
  const second = turns.run(async () => events.push("second"));
  assert.equal(turns.busy, true);
  await assert.rejects(first, /failed/);
  await second;
  assert.deepEqual(events, ["start", "failed", "second"]);
  assert.equal(turns.busy, false);
});
