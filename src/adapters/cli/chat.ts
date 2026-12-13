import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { AgentLoop } from "../../agent/agent-loop.js";
import { parseArgs } from "node:util";
import { loadAgentConfig } from "../../agent/config.js";
import type { ModelContext } from "../../agent/model-provider/provider.js";
import { createModelProvider } from "../../agent/model-provider/create-provider.js";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    config: { type: "string", default: "agent.json" },
    reauthorize: { type: "boolean", default: false },
  } });
  const config = await loadAgentConfig(values.config);
  const model = await createModelProvider(config, values.reauthorize);
  const sessionId = randomUUID();
  const history: ModelContext["history"][number][] = [];
  const loop = new AgentLoop(
    { build: async () => ({ instructions: ["You are Homie, a helpful household assistant. Reply in the user's language."], history, data: [] }) },
    model,
    { available: async () => [], execute: async () => { throw new Error("Tools are unavailable in this preview."); } },
    { save: async () => { throw new Error("Checkpoints are unavailable in this preview."); } },
  );

  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  console.log(`Homie (${config.provider}/${config.model}). Type /exit to quit or /reset to clear history.`);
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

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to start Homie.");
  process.exitCode = 1;
});
