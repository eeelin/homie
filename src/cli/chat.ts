import { createInterface } from "node:readline";
import { Value } from "@sinclair/typebox/value";
import { ChatErrorSchema, ChatReplySchema, type ChatMessage } from "#schema/agent/api/chat.js";
import { readConnection } from "#gateway/profile.js";
import { connect, request } from "./gateway.js";

export async function chat(trace: boolean): Promise<void> {
  const api = await connect();
  if (!api) throw new Error("Gateway stopped. Run homie gateway start first.");
  if (api.status.starting) throw new Error("Gateway is still starting. Finish authorization in the original terminal.");
  const terminal = createInterface({ input: process.stdin, output: process.stdout, terminal: Boolean(process.stdin.isTTY) });
  try {
    console.log(`Homie (${api.status.label}). Type /exit to quit or /reset to clear history.`);
    terminal.setPrompt("You> ");
    if (process.stdin.isTTY) terminal.prompt();
    for await (const line of terminal) {
      const text = line.trim();
      if (text === "/exit") break;
      if (text) {
        try {
          const current = await readConnection();
          if (!current || current.token !== api.connection.token) {
            throw new Error("Gateway changed or stopped. Reconnect with homie chat.");
          }
          const reset = text === "/reset";
          const message: ChatMessage = { text };
          const response = await request(api.connection, "/session/messages", {
            method: reset ? "DELETE" : "POST",
            headers: { ...(trace && { "X-Homie-Trace": "1" }), "Content-Type": "application/json" },
            ...(reset ? {} : { body: JSON.stringify(message) }),
            signal: AbortSignal.timeout(35_000),
          });
          if (reset && response.status === 204) {
            console.log("Conversation cleared.");
          } else {
            const payload: unknown = await response.json();
            if (trace && (Value.Check(ChatReplySchema, payload) || Value.Check(ChatErrorSchema, payload))) {
              for (const event of payload.trace ?? []) console.error(JSON.stringify(event));
            }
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
  }
}
