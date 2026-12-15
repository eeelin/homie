import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeResponsesTurn, encodeResponsesRequest } from "#agent/model-provider/codecs/openai/v1/responses.js";
import { parseToolTurn } from "#agent/model-provider/parse-turn.js";

const input = { zone: "UTC" };
const value = { hour: 10 };
const call = { id: "call_1", name: "clock", input };
const fn = { name: call.name, arguments: JSON.stringify(input) };
const responseCall = { id: "fc_1", type: "function_call", call_id: call.id, ...fn };

test("native object arguments and JSON arguments produce the same tool call", () => {
  const native = parseToolTurn(call.id, call.name, input);
  const decoded = decodeResponsesTurn("first", [responseCall]);
  assert.deepEqual(decoded.call, native.call);
  assert.throws(() => parseToolTurn(call.id, call.name, JSON.stringify(input)), /Invalid tool call/);
});

test("providers sharing the Responses format keep private replay items isolated", () => {
  const output = [{ type: "reasoning", encrypted_content: "synthetic" }, responseCall];
  const turn = decodeResponsesTurn("first", output);
  const replay = { instructions: [], tools: [], data: [], history: [{ role: "tool", turn, value }] };
  const result = { type: "function_call_output", call_id: call.id, output: JSON.stringify(value) };
  assert.deepEqual(encodeResponsesRequest("first", "test", replay).input, [...output, result]);
  assert.deepEqual(encodeResponsesRequest("second", "test", replay).input, [
    { type: "function_call", call_id: call.id, ...fn }, result,
  ]);
});
