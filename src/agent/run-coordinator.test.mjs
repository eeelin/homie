import assert from "node:assert/strict";
import { test } from "node:test";
import { RunCoordinator } from "#agent/run-coordinator.js";
import { RunLimitError } from "#agent/run-limits.js";

test("the queue distinguishes a run deadline from a tool failure", async () => {
  const failures = [];
  const queue = {
    claimNext: async now => ({ deadlineAt: now + 30_000 }),
    fail: async (_, reason) => failures.push(reason),
    finish: async () => assert.fail("Unexpected completion"),
  };
  for (const reason of ["deadline", "tool_timeout"]) {
    const worker = new RunCoordinator(queue, {
      execute: async () => { throw new RunLimitError(reason); },
    });
    await worker.tick();
  }
  assert.deepEqual(failures, ["deadline", "execution_error"]);
});
