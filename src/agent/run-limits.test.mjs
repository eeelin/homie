import assert from "node:assert/strict";
import { test } from "node:test";
import { RunBudget } from "#agent/run-limits.js";

const signal = new AbortController().signal;
const limits = { modelStepLimit: 2, deadlineAt: Date.now() + 30_000 };

test("expired and invalid budgets never start work", async () => {
  const expired = new RunBudget({ ...limits, deadlineAt: Date.now() - 1 }, signal);
  await assert.rejects(expired.wait(() => assert.fail("Unexpected work")), { reason: "deadline" });
  for (const modelStepLimit of [0, -1, 1.5, Infinity]) {
    assert.throws(() => new RunBudget({ ...limits, modelStepLimit }, signal), /Invalid run limits/);
  }
});

test("a shorter tool timeout aborts the handler even if it never resolves", async () => {
  const budget = new RunBudget(limits, signal);
  let handler;
  await assert.rejects(budget.wait(s => {
    handler = s;
    return new Promise(() => {});
  }, 15), { reason: "tool_timeout" });
  assert.ok(handler.aborted);
});

test("run deadline takes priority over a longer tool timeout", async () => {
  const budget = new RunBudget({ ...limits, deadlineAt: Date.now() + 25 }, signal);
  await assert.rejects(budget.wait(() => new Promise(() => {}), 1_000), { reason: "deadline" });
});

test("parent cancellation interrupts a pending operation", async () => {
  const parent = new AbortController();
  const pending = new RunBudget(limits, parent.signal).wait(() => new Promise(() => {}));
  parent.abort();
  await assert.rejects(pending, { name: "AbortError" });
});
