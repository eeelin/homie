import assert from "node:assert/strict";
import { test } from "node:test";
import { AgentLoop } from "#agent/agent-loop.js";

const context = { build: async () => ({ instructions: [], history: [], data: [] }) };
const turn = { kind: "tool", call: { name: "clock", input: {}, id: "call-1" } };
const model = { next: async () => turn };
const run = { id: "test-run", event: { id: "test-event" }, deadlineAt: Date.now() + 30_000, modelStepLimit: 1 };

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

test("a stalled model ends with a deadline trace and no later dispatch", async () => {
  const events = [];
  const loop = new AgentLoop(context, { next: () => new Promise(() => {}) }, {
    available: async () => [],
    execute: async () => assert.fail("Unexpected dispatch"),
  }, undefined, event => events.push(event));
  await assert.rejects(loop.execute({ ...run, deadlineAt: Date.now() + 50 }, new AbortController().signal),
    { reason: "deadline" });
  assert.equal(events.at(-1).outcome, "deadline");
  assert.equal(events.filter(event => event.event === "run.end").length, 1);
});

test("trace failures cannot interrupt a successful run", async () => {
  const reply = { kind: "reply", text: "Hello" };
  const loop = new AgentLoop(context, { next: async () => reply }, { available: async () => [] },
    undefined, () => { throw new Error("Sink unavailable"); });
  assert.deepEqual(await loop.execute(run, new AbortController().signal), reply);
});

test("a late tool response cannot trigger another model step after timeout", async () => {
  const events = [];
  let complete;
  let calls = 0;
  const loop = new AgentLoop(context, {
    next: async () => {
      calls++;
      return turn;
    },
  }, {
    available: async () => [{ name: "clock" }],
    execute: () => new Promise(resolve => { complete = resolve; }),
  }, undefined, event => events.push(event));
  await assert.rejects(loop.execute({
    ...run, modelStepLimit: 2, toolTimeoutMs: 20,
  }, new AbortController().signal), { reason: "tool_timeout" });
  complete({ kind: "value", value: "Late result" });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 1);
  assert.equal(events.at(-1).outcome, "tool_timeout");
  assert.ok(!events.some(event => event.event === "tool.end"));
});
