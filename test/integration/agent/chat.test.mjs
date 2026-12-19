import assert from "node:assert/strict";
import { test } from "node:test";
import { composeChat } from "#gateway/composition.js";
import { mockProvider } from "#agent/model-provider/mock/index.js";

const tool = { name: "get_current_time", input: {} };
const request = { kind: "tool", call: { ...tool, id: "first" } };
const reply = { kind: "reply", text: "Done" };
const utc = "2026-01-01T00:00:00.000Z";

test("chat builds ordered step history and commits only the completed conversation", async () => {
  const contexts = [];
  const second = { ...request, call: { ...tool, id: "second" } };
  const turns = [reply, request, second, reply, reply, reply];
  const chat = composeChat({
    next: async context => {
      contexts.push(context);
      return turns.shift();
    },
  }, { now: () => new Date(utc) });

  await chat.send({ text: "Hello" });
  await chat.send({ text: "Check twice" });
  await chat.send({ text: "Follow up" });
  chat.reset();
  await chat.send({ text: "New question" });

  const history = [
    { role: "member", text: "Hello" }, { role: "agent", text: "Done" },
    { role: "member", text: "Check twice" },
  ];
  const firstResult = { role: "tool", turn: request, value: { utc } };
  assert.deepEqual(contexts[1].history, history);
  assert.deepEqual(contexts[2].history, [...history, firstResult]);
  assert.deepEqual(contexts[3].history, [...history, firstResult, { ...firstResult, turn: second }]);
  assert.deepEqual(contexts[4].history, [...history, { role: "agent", text: "Done" }, { role: "member", text: "Follow up" }]);
  assert.deepEqual(contexts[5].history, [{ role: "member", text: "New question" }]);
  for (const context of contexts) assert.deepEqual(context.tools.map(tool => tool.name), ["get_current_time"]);
});

test("failed tool runs leave no partial messages or observations", async () => {
  const turns = [request, { ...request, call: { ...tool, name: "unregistered", id: "bad" } }, reply];
  const histories = [];
  const chat = composeChat({
    next: async context => {
      histories.push(context.history);
      return turns.shift();
    },
  });
  await assert.rejects(chat.send({ text: "Fail" }), /Tool unavailable/);
  await chat.send({ text: "Retry" });
  assert.deepEqual(histories.at(-1), [{ role: "member", text: "Retry" }]);
});

test("weekday answers use a fresh clock observation for each question", async () => {
  const readings = [new Date(2026, 0, 1, 12), new Date(2026, 0, 2, 12)];
  const chat = composeChat(mockProvider, { now: () => readings.shift() });
  assert.deepEqual(await chat.send({ text: "What day is it?" }), { text: "Today is Thursday." });
  assert.deepEqual(await chat.send({ text: "What day is it?" }), { text: "Today is Friday." });
  assert.equal(readings.length, 0);
});

test("terminal step exhaustion stops repeated clock calls and allows a new message", async () => {
  let steps = 0;
  let reads = 0;
  const chat = composeChat({
    next: async ({ history }) => {
      if (history.at(-1).text === "Retry") {
        assert.deepEqual(history, [{ role: "member", text: "Retry" }]);
        return reply;
      }
      return { kind: "tool", call: { ...tool, id: String(++steps) } };
    },
  }, {
    now: () => {
      reads++;
      return new Date(utc);
    },
  });
  await assert.rejects(chat.send({ text: "Repeat" }), /Model step limit/);
  assert.equal(steps, 4);
  assert.equal(reads, 3);
  assert.deepEqual(await chat.send({ text: "Retry" }), { text: "Done" });
});

test("traces exclude message content, raw errors, unknown tools and private provider state", async () => {
  const events = [];
  const turns = [
    { ...request, call: { ...tool, id: "PRIVATE-ID" }, text: "PRIVATE-TEXT",
      continuation: { provider: "test", items: ["PRIVATE-STATE"] } },
    { kind: "reply", text: "PRIVATE-ANSWER" },
    { kind: "tool", call: { id: "x", name: "PRIVATE-NAME", input: { data: "PRIVATE-INPUT" } } },
  ];
  const chat = composeChat({
    next: async () => {
      if (!turns.length) throw new Error("PRIVATE-ERROR");
      return turns.shift();
    },
  }, { now: () => new Date(utc), trace: event => events.push(event) });
  await chat.send({ text: "PRIVATE-MESSAGE" });
  await assert.rejects(chat.send({ text: "Denied" }), /Tool unavailable/);
  await assert.rejects(chat.send({ text: "Fail" }), /PRIVATE-ERROR/);
  assert.doesNotMatch(JSON.stringify(events), /PRIVATE|2026-01-01/);
  assert.deepEqual(events.filter(e => e.event === "run.end").map(e => e.outcome), ["reply", "error", "error"]);
  assert.equal(new Set(events.map(e => e.runId)).size, 3);
});

test("a provider exception cannot impersonate the run deadline", async () => {
  const events = [];
  const chat = composeChat({
    next: async () => { throw new DOMException("PRIVATE", "TimeoutError"); },
  }, { trace: event => events.push(event) });
  await assert.rejects(chat.send({ text: "Time?" }), /PRIVATE/);
  assert.equal(events.at(-1).outcome, "error");
});
