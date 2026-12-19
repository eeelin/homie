import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { TraceSink } from "#agent/run-trace.js";
import { loadAgentConfig } from "#agent/config.js";
import { createModelProvider } from "#agent/model-provider/index.js";
import { createChatServer } from "./api/chat-server.js";
import { composeChat } from "./composition.js";

export async function startAppServer(configPath: string, reauthorize: boolean, trace?: TraceSink) {
  const config = await loadAgentConfig(configPath);
  const model = await createModelProvider(config, reauthorize);
  const token = randomBytes(32).toString("base64url");
  const chat = composeChat(model, trace ? { trace } : {});
  const server = createChatServer(chat, token);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Unable to start the chat API.");
  }
  return {
    url: `http://127.0.0.1:${address.port}/session/messages`,
    token,
    label: `${config.provider}/${config.model}`,
    close: () => server.close(),
  };
}
