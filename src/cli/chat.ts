import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { Value } from "@sinclair/typebox/value";
import { ChatErrorSchema, ChatReplySchema, type ChatMessage } from "#schema/agent/api/chat.js";
import { startAppServer } from "#app/index.js";

async function main(): Promise<void> {
  const { values } = parseArgs({ options: {
    config: { type: "string", default: "agent.json" },
    trace: { type: "boolean", default: false },
    reauthorize: { type: "boolean", default: false },
  } });
  const api = await startAppServer(values.config, values.reauthorize,
    values.trace ? event => console.error(JSON.stringify(event)) : undefined,
  );
  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  try {
    console.log(`Homie (${api.label}). Type /exit to quit or /reset to clear history.`);
    terminal.setPrompt("You> ");
    if (process.stdin.isTTY) terminal.prompt();
    for await (const line of terminal) {
      const text = line.trim();
      if (text === "/exit") break;
      if (text) {
        try {
          const reset = text === "/reset";
          const message: ChatMessage = { text };
          const response = await fetch(api.url, {
            method: reset ? "DELETE" : "POST",
            headers: { Authorization: `Bearer ${api.token}`, "Content-Type": "application/json" },
            ...(reset ? {} : { body: JSON.stringify(message) }),
            signal: AbortSignal.timeout(35_000),
          });
          if (reset && response.status === 204) {
            console.log("Conversation cleared.");
          } else {
            const payload: unknown = await response.json();
            if (!response.ok) {
              throw new Error(Value.Check(ChatErrorSchema, payload) ? payload.error : `Chat API failed (HTTP ${response.status}).`);
            }
            if (!Value.Check(ChatReplySchema, payload)) throw new Error("Invalid reply from the chat API.");
            console.log(`Homie> ${payload.text}`);
          }
        } catch (error) {
          console.error(error instanceof Error ? error.message : "Chat request failed.");
        }
      }
      if (process.stdin.isTTY) terminal.prompt();
    }
  } finally {
    terminal.close();
    api.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Unable to start Homie.");
  process.exitCode = 1;
});
