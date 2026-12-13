import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { AgentLoop } from "../../agent/agent-loop.js";
import type { ModelContext, ModelProvider } from "../../agent/model-provider/provider.js";
import { ChatCompletionsProvider } from "../../agent/model-provider/chat-completions.js";
import { signInWithChatGpt } from "../../agent/model-provider/chatgpt-auth.js";
import { ChatGptResponsesProvider } from "../../agent/model-provider/chatgpt-responses.js";

async function main(): Promise<void> {
  const mock = process.argv.includes("--mock");
  const chatgpt = process.argv.includes("--chatgpt");
  if (mock && chatgpt) throw new Error("Choose either --mock or --chatgpt.");
  const model = mock ? mockProvider : chatgpt ? await chatGptProvider() : configuredProvider();
  const sessionId = randomUUID();
  const history: ModelContext["history"][number][] = [];
  const loop = new AgentLoop(
    { build: async () => ({ instructions: ["You are Homie, a helpful household assistant. Reply in the user's language."], history, data: [] }) },
    { next: (context, signal) => model.next(context, signal) },
    { available: async () => [], execute: async () => { throw new Error("Tools are unavailable in this preview."); } },
    { save: async () => { throw new Error("Checkpoints are unavailable in this preview."); } },
  );

  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  console.log(`Homie (${mock ? "mock" : chatgpt ? "ChatGPT plan" : "model"}). Type /exit to quit or /reset to clear history.`);
  try {
    terminal.setPrompt("You> ");
    if (process.stdin.isTTY) terminal.prompt();
    for await (const line of terminal) {
      const message = line.trim();
      if (message === "/exit") break;
      if (message === "/reset") {
        history.length = 0;
        console.log("Conversation cleared.");
      } else if (message) {
        const id = randomUUID();
        const timeout = 30_000;
        history.push({ role: "member", text: message });
        try {
          const outcome = await loop.execute({
            id,
            ownershipToken: id,
            deadlineAt: Date.now() + timeout,
            modelStepLimit: 1,
            event: {
              id, sourceKey: id, sessionId,
              scope: { householdId: "local", actor: { kind: "member", memberId: "local" }, audience: { kind: "private", memberId: "local" } },
              payload: { kind: "message", text: message },
            },
          }, AbortSignal.timeout(timeout));
          if (outcome.kind !== "reply") throw new Error("The preview expected a text reply.");
          history.push({ role: "agent", text: outcome.text });
          console.log(`Homie> ${outcome.text}`);
        } catch (error) {
          history.pop();
          console.error(error instanceof Error ? error.message : "Model request failed.");
        }
      }
      if (process.stdin.isTTY) terminal.prompt();
    }
  } finally {
    terminal.close();
  }
}

const mockProvider: ModelProvider = {
  async next({ history }) {
    const count = history.filter(({ role }) => role === "member").length;
    return { kind: "reply", text: `[mock, turn ${count}] ${history.at(-1)?.text ?? ""}` };
  },
};

function configuredProvider(): ModelProvider {
  const { HOMIE_MODEL_URL, HOMIE_MODEL, HOMIE_API_KEY } = process.env;
  if (!HOMIE_MODEL_URL || !HOMIE_MODEL) {
    throw new Error("Set HOMIE_MODEL_URL and HOMIE_MODEL, or run pnpm run chat --mock.");
  }
  return new ChatCompletionsProvider(HOMIE_MODEL_URL, HOMIE_MODEL, HOMIE_API_KEY);
}

async function chatGptProvider(): Promise<ModelProvider> {
  const model = process.env.HOMIE_MODEL;
  if (!model) throw new Error("Set HOMIE_MODEL to a model available on your ChatGPT plan.");
  await signInWithChatGpt(process.argv.includes("--reauthorize"));
  return new ChatGptResponsesProvider(model, () => signInWithChatGpt());
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to start Homie.");
  process.exitCode = 1;
});
