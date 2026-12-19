import assert from "node:assert/strict";
import { test } from "node:test";
import { composeApplication } from "#gateway/composition.js";
import { mockProvider } from "#agent/model-provider/mock/index.js";
import { ToolRegistry } from "#agent/tool-registry.js";
import { clockTool } from "#agent/tools/clock.js";

const scope = {
  householdId: "home",
  actor: { kind: "member", memberId: "parent" },
  audience: { kind: "private", memberId: "parent" },
};
const run = { event: { scope }, modelStepLimit: 2 };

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
