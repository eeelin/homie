import assert from "node:assert/strict";
import { test } from "node:test";
import { Type } from "@sinclair/typebox";
import { composeApplication } from "#app/composition.js";
import { mockProvider } from "#agent/model-provider/mock/index.js";
import { createToolGateway } from "#agent/tool-gateway.js";
import { ToolRegistry } from "#agent/tool-registry.js";
import { clockTool } from "#agent/tools/clock.js";

const scope = {
  householdId: "home",
  actor: { kind: "member", memberId: "parent" },
  audience: { kind: "private", memberId: "parent" },
};
const run = { event: { scope }, modelStepLimit: 2 };
const call = { id: "request-1", name: "lookup", input: { subject: "child" } };
const signal = new AbortController().signal;
const policy = {
  canDiscover: async ({ householdId, actor, audience }, name) =>
    householdId === "home" && actor.memberId === "parent" && audience.kind === "private" && name === "lookup",
  canExecute: async (_, request) => request.input.subject === "child",
};

function fixture(result = { kind: "value", value: { count: 3 } }, access = policy) {
  const registry = new ToolRegistry();
  const calls = [];
  const definition = {
    name: "lookup", description: "Read a synthetic count.",
    inputSchema: Type.Object({ subject: Type.String() }, { additionalProperties: false }),
    outputSchema: Type.Object({ count: Type.Integer() }, { additionalProperties: false }),
    async execute(...args) {
      calls.push(args);
      return result;
    },
  };
  registry.register(definition);
  registry.register(clockTool());
  return { registry, definition, calls, gateway: createToolGateway(registry, access) };
}

test("registration rejects duplicate names, malformed descriptors and missing schemas", () => {
  const { registry, definition } = fixture();
  assert.throws(() => registry.register(definition), /Duplicate tool name/);
  assert.throws(() => registry.register({ ...definition, name: "bad name" }), /Invalid tool descriptor/);
  assert.throws(() => registry.register({ ...definition, name: "missing", outputSchema: undefined }), /Invalid tool schema/);
  assert.throws(() => registry.register({ ...definition, name: "array", inputSchema: Type.Array(Type.String()) }), /Invalid tool schema/);
});

test("discovery exposes isolated descriptors and execution receives the trusted scope", async () => {
  const { gateway, calls } = fixture();
  const tools = await gateway.available(run);
  assert.deepEqual(tools.map(tool => tool.name), ["lookup"]);
  assert.deepEqual(Object.keys(tools[0]).sort(), ["description", "inputSchema", "name"]);
  tools[0].inputSchema.properties.subject.type = "number";
  assert.equal((await gateway.available(run))[0].inputSchema.properties.subject.type, "string");
  assert.deepEqual(await gateway.execute(run, call, signal), { kind: "value", value: { count: 3 } });
  assert.deepEqual(calls, [[scope, call.input, signal]]);
});

test("a hidden or unknown tool cannot be invoked directly", async () => {
  const { gateway, calls } = fixture();
  for (const change of [
    { householdId: "other" },
    { actor: { kind: "device", deviceId: "display" } },
    { audience: { kind: "group", channelId: "family" } },
  ]) {
    const other = { event: { scope: { ...scope, ...change } } };
    assert.deepEqual(await gateway.available(other), []);
    await assert.rejects(gateway.execute(other, call, signal), { message: "Tool unavailable." });
  }
  await assert.rejects(gateway.execute(run, { ...call, name: "unknown" }, signal), { message: "Tool unavailable." });
  assert.equal(calls.length, 0);
});

test("execution rechecks visibility and authorizes the specific request", async () => {
  let visible = true;
  const { gateway, calls } = fixture(undefined, { ...policy, canDiscover: async () => visible });
  assert.equal((await gateway.available(run)).length, 2);
  await assert.rejects(gateway.execute(run, { ...call, input: { subject: "other" } }, signal), /Tool unavailable/);
  visible = false;
  await assert.rejects(gateway.execute(run, call, signal), /Tool unavailable/);
  assert.equal(calls.length, 0);
});

test("invalid calls and extra arguments are rejected before the handler", async () => {
  const { gateway, calls } = fixture();
  await assert.rejects(gateway.execute(run, { ...call, id: "" }, signal), /Invalid tool call/);
  for (const input of [{}, { subject: 3 }, { ...call.input, householdId: "other" }]) {
    await assert.rejects(gateway.execute(run, { ...call, input }, signal), /Invalid tool input/);
  }
  assert.equal(calls.length, 0);
});

test("malformed results stay out of history and waiting references are preserved", async () => {
  for (const result of [
    { kind: "value", value: { count: "private" } },
    { kind: "value", value: { count: 1, private: true } },
    { kind: "waiting", reference: " " },
    { kind: "unknown" },
  ]) {
    await assert.rejects(fixture(result).gateway.execute(run, call, signal), { message: "Invalid tool result." });
  }
  const waiting = { kind: "waiting", reference: "approval-1" };
  assert.deepEqual(await fixture(waiting).gateway.execute(run, call, signal), waiting);
});

test("cancellation while authorizing prevents execution", async () => {
  const controller = new AbortController();
  const { gateway, calls } = fixture(undefined, {
    ...policy,
    canExecute: async () => {
      controller.abort();
      return true;
    },
  });
  await assert.rejects(gateway.execute(run, call, controller.signal), { name: "AbortError" });
  assert.equal(calls.length, 0);
});

test("mock model calls the registered UTC clock through the gateway", async () => {
  const utc = "2026-01-01T00:00:00.000Z";
  const registry = new ToolRegistry();
  registry.register(clockTool(() => new Date(utc)));
  let outcome;
  const { worker } = composeApplication({
    queue: {
      claimNext: async now => ({ ...run, deadlineAt: now + 5000 }),
      finish: async (_, result) => { outcome = result; },
      fail: async (_, reason) => assert.fail(reason),
    },
    context: {
      build: async (_, observations) => ({
        instructions: [], data: [],
        history: [{ role: "member", text: "/tool get_current_time {}" }, ...observations],
      }),
    },
    model: mockProvider,
    toolRegistry: registry,
    toolPolicy: {
      canDiscover: async (_, name) => name === "get_current_time",
      canExecute: async (_, request) => request.name === "get_current_time",
    },
    checkpoints: { save: () => assert.fail("Unexpected yield") },
    ledger: {},
  });
  assert.equal(await worker.tick(), true);
  assert.deepEqual(outcome, { kind: "reply", text: JSON.stringify({ utc }) });
});
