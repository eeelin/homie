import assert from "node:assert/strict";
import { test } from "node:test";
import { RunTracer } from "#agent/run-trace.js";

test("opaque identifiers and unexpected fields never enter trace output", () => {
  const events = [];
  const tracer = new RunTracer("private-run", event => events.push(event));
  tracer.start("private-event");
  tracer.emit(1, { event: "model.start", prompt: "private-input" });
  tracer.emit(1, { event: "run.end", outcome: "reply" });
  assert.deepEqual(events.map(event => event.event), ["run.start", "run.end"]);
  assert.equal(events[0].runId, events[1].runId);
  assert.doesNotMatch(JSON.stringify(events), /private/);
});
