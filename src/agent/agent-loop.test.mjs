import assert from "node:assert/strict";
import { test } from "node:test";
import { AgentLoop } from "#agent/agent-loop.js";

const context = { build: async () => ({ instructions: [], history: [], data: [] }) };
const turn = { kind: "tool", call: { name: "clock", input: {}, id: "call-1" } };
const model = { next: async () => turn };
const run = { modelStepLimit: 1 };

test("a terminal run rejects a final tool request without executing it", async () => {
  const loop = new AgentLoop(context, model, {
    available: async () => [],
    execute: async () => assert.fail("Tool should not run"),
  });
  await assert.rejects(loop.execute(run, new AbortController().signal), /Model step limit/);
});

test("a worker can checkpoint a final observation and yield", async () => {
  const loop = new AgentLoop(context, model, {
    available: async () => [],
    execute: async () => ({ kind: "value", value: 42 }),
  }, {
    save: async (_, observations) => {
      assert.deepEqual(observations, [{ role: "tool", turn, value: 42 }]);
      return "checkpoint-1";
    },
  });
  assert.deepEqual(await loop.execute(run, new AbortController().signal), {
    kind: "yield", checkpointRef: "checkpoint-1",
  });
});

test("a reply arriving after cancellation is discarded", async () => {
  const controller = new AbortController();
  const loop = new AgentLoop(context, {
    next: async () => {
      controller.abort();
      return { kind: "reply", text: "Late reply" };
    },
  }, { available: async () => [] });
  await assert.rejects(loop.execute(run, controller.signal), { name: "AbortError" });
});
