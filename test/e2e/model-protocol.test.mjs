import assert from "node:assert/strict";
import { test } from "node:test";
import { Value } from "@sinclair/typebox/value";
import {
  ModelContextSchema, ModelMessageSchema, ModelTurnSchema, ToolDescriptorSchema,
} from "#schema/agent/model-provider/protocol.js";

const tool = {
  name: "clock", description: "Read the time.",
  inputSchema: { type: "object", properties: { zone: { type: "string" } } },
};
const call = { name: tool.name, id: "call_1", input: { zone: "UTC" } };
const turn = { kind: "tool", call, continuation: { provider: "test", items: [{ id: "item_1" }] } };
const observation = { role: "tool", turn, value: { hour: 10 } };

test("model context accepts a serialized conversation with a complete tool observation", () => {
  const context = {
    instructions: ["Help."],
    history: [{ role: "member", text: "Time?" }, observation, { role: "agent", text: "10 UTC" }],
    tools: [tool],
    data: [{ values: [1, null, false, { label: "UTC" }] }],
  };
  assert.ok(Value.Check(ModelContextSchema, JSON.parse(JSON.stringify(context))));
  assert.ok(Value.Check(ModelTurnSchema, { kind: "reply", text: "10 UTC" }));
  assert.ok(!Value.Check(ModelContextSchema, { ...context, data: [undefined] }));
  assert.ok(!Value.Check(ModelContextSchema, { ...context, history: [{ role: "tool", turn }] }));
});

test("protocol rejects mixed turn variants and malformed nested fields", () => {
  for (const invalid of [
    { kind: "reply", text: "   " },
    { kind: "reply", text: "OK", call },
    { ...turn, call: { ...call, input: [] } },
    { ...turn, continuation: { provider: "test", items: [Infinity] } },
  ]) assert.equal(Value.Check(ModelTurnSchema, invalid), false);
  assert.equal(Value.Check(ModelMessageSchema, { ...observation, role: "agent" }), false);
  assert.equal(Value.Check(ModelMessageSchema, { ...observation, turn: { kind: "reply", text: "OK" } }), false);
  assert.equal(Value.Check(ToolDescriptorSchema, { ...tool, inputSchema: { type: "array" } }), false);
  assert.equal(Value.Check(ToolDescriptorSchema, { ...tool, name: "invalid name" }), false);
});
