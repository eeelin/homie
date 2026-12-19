import assert from "node:assert/strict";
import { test } from "node:test";
import { composeChat } from "#gateway/composition.js";
import { AgentLoop } from "#agent/agent-loop.js";
import { mockProvider } from "#agent/model-provider/mock/index.js";
import { ChatCompletionsProvider } from "#agent/model-provider/openai/chat-completions.js";
import { ChatGptResponsesProvider } from "#agent/model-provider/openai/chatgpt-responses.js";

const tool = {
  name: "clock", description: "Read the time.",
  inputSchema: { type: "object", properties: { zone: { type: "string" } } },
};
const definition = { name: tool.name, description: tool.description, parameters: tool.inputSchema, strict: false };
const input = { zone: "UTC" };
const value = { hour: 10 };
const context = {
  instructions: ["Help."], history: [{ role: "member", text: "Time?" }], tools: [tool], data: [],
};
const signal = new AbortController().signal;
const chat = new ChatCompletionsProvider("https://example.invalid", "test", undefined);
const responses = new ChatGptResponsesProvider("test", async () => "synthetic");
const call = { id: "call_1", name: tool.name, input };
const fn = { name: call.name, arguments: JSON.stringify(input) };
const chatCall = { id: call.id, type: "function", function: fn };
const responseCall = { id: "fc_1", type: "function_call", call_id: call.id, ...fn };

function completion(message, finish_reason = "stop") {
  return Response.json({ choices: [{ finish_reason, message }] });
}

function stream(output) {
  const event = JSON.stringify({ type: "response.completed", response: { output } });
  return new Response("data: " + event + "\r\n\r\n");
}

function intercept(t, ...replies) {
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    requests.push(JSON.parse(options.body));
    return replies.shift();
  });
  return requests;
}

async function roundTrip(provider) {
  const turn = await provider.next(context, signal);
  assert.equal(turn.kind, "tool");
  assert.deepEqual(turn.call, call);
  const history = [...context.history, { role: "tool", turn, value }];
  assert.deepEqual(await provider.next({ ...context, history }, signal), { kind: "reply", text: "10 UTC" });
}

test("Chat Completions correlates tool results and preserves assistant text", async t => {
  const message = { role: "assistant", content: "Checking", tool_calls: [chatCall] };
  const requests = intercept(t, completion(message, "tool_calls"), completion({ content: "10 UTC" }));
  await roundTrip(chat);
  assert.deepEqual(requests[0].tools, [{ type: "function", function: definition }]);
  assert.equal(requests[0].parallel_tool_calls, false);
  assert.deepEqual(requests[1].messages, [
    { role: "system", content: "Help." }, { role: "user", content: "Time?" }, message,
    { role: "tool", tool_call_id: call.id, content: JSON.stringify(value) },
  ]);
});

test("Responses replays stateless output and uses call_id instead of item id", async t => {
  const output = [{ type: "reasoning", encrypted_content: "synthetic", summary: [] }, responseCall];
  const requests = intercept(t, stream(output),
    stream([{ type: "message", content: [{ type: "output_text", text: "10 UTC" }] }]));
  await roundTrip(responses);
  assert.deepEqual(requests[0].tools, [{ type: "function", ...definition }]);
  assert.equal(requests[0].parallel_tool_calls, false);
  assert.equal(requests[0].store, false);
  assert.deepEqual(requests[0].include, ["reasoning.encrypted_content"]);
  assert.deepEqual(requests[1].input, [
    { role: "user", content: "Time?" }, ...output,
    { type: "function_call_output", call_id: call.id, output: JSON.stringify(value) },
  ]);
});

test("mock loop passes the complete observation back to the model", async () => {
  const history = [{ role: "member", text: '/tool clock {"zone":"UTC"}' }];
  const loop = new AgentLoop({
    build: async (_, observations) => ({ ...context, history: [...history, ...observations] }),
  }, mockProvider, {
    available: async () => [tool],
    execute: async (_, actual) => {
      assert.deepEqual(actual, { ...call, id: "mock-1" });
      return { kind: "value", value };
    },
  }, { save: () => assert.fail("Unexpected yield") });
  assert.deepEqual(await loop.execute({ id: "test-run", event: { id: "test-event" }, deadlineAt: Date.now() + 30_000, modelStepLimit: 2 }, signal), { kind: "reply", text: JSON.stringify(value) });
  const reply = await mockProvider.next({ ...context, history, tools: [] }, signal);
  assert.equal(reply.kind, "reply");
});

test("reject malformed, truncated and multiple calls without exposing arguments", async t => {
  intercept(t,
    stream([{ ...responseCall, arguments: "private-data" }]),
    stream([{ ...responseCall, arguments: "[]" }]),
    stream([{ ...responseCall, call_id: "" }]),
    stream([responseCall, responseCall]),
    completion({ tool_calls: [chatCall] }, "length"),
    completion({ tool_calls: [chatCall, chatCall] }, "tool_calls"),
    new Response('data: {"type":"response.function_call_arguments.done"}\n\n'),
  );
  await assert.rejects(responses.next(context, signal), { message: "Invalid JSON in tool arguments." });
  await assert.rejects(responses.next(context, signal), /Invalid tool call/);
  await assert.rejects(responses.next(context, signal), /Invalid tool call/);
  await assert.rejects(responses.next(context, signal), /Expected one function call/);
  await assert.rejects(chat.next(context, signal), /Incomplete tool call/);
  await assert.rejects(chat.next(context, signal), /Expected one function call/);
  await assert.rejects(responses.next(context, signal), /stream ended/);
});

test("plain chat omits tool options on both transports", async t => {
  const requests = intercept(t, completion({ content: "Hello", tool_calls: [] }),
    stream([{ type: "message", content: [{ type: "output_text", text: "Hello" }] }]));
  for (const provider of [chat, responses]) {
    assert.deepEqual(await provider.next({ ...context, tools: [] }, signal), { kind: "reply", text: "Hello" });
  }
  for (const request of requests) {
    assert.equal(request.tools, undefined);
    assert.equal(request.parallel_tool_calls, undefined);
    assert.equal(request.include, undefined);
  }
});

test("Responses reconstructs a foreign turn without forwarding provider state", async t => {
  const requests = intercept(t, stream([{ type: "message", content: [{ type: "output_text", text: "OK" }] }]));
  const turn = { kind: "tool", call, continuation: { provider: "other", items: ["private"] } };
  await responses.next({ ...context, history: [{ role: "tool", turn, value }] }, signal);
  assert.deepEqual(requests[0].input, [
    { type: "function_call", call_id: call.id, ...fn },
    { type: "function_call_output", call_id: call.id, output: JSON.stringify(value) },
  ]);
});

test("chat returns the registered clock result to both OpenAI transports", async t => {
  const utc = "2026-01-01T12:00:00.000Z";
  const clock = { name: "get_current_time", arguments: "{}" };
  const question = { text: "What day is it in UTC?" };
  const answer = { text: "Thursday" };
  const requests = intercept(t,
    completion({ tool_calls: [{ ...chatCall, function: clock }] }, "tool_calls"),
    completion({ content: answer.text }),
    stream([{ ...responseCall, ...clock }]),
    stream([{ type: "message", content: [{ type: "output_text", text: answer.text }] }]),
  );
  for (const provider of [chat, responses]) {
    assert.deepEqual(await composeChat(provider, { now: () => new Date(utc) }).send(question), answer);
  }
  assert.equal(requests.length, 4);
  assert.equal(requests[0].tools[0].function.name, clock.name);
  assert.deepEqual(requests[1].messages.at(-1), {
    role: "tool", tool_call_id: call.id, content: JSON.stringify({ utc }),
  });
  assert.equal(requests[2].tools[0].name, clock.name);
  assert.deepEqual(requests[3].input.at(-1), {
    type: "function_call_output", call_id: call.id, output: JSON.stringify({ utc }),
  });
});
