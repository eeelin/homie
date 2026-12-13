import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { loadAgentConfig } from "../agent/config.js";
import { createModelProvider } from "../agent/model-provider/index.js";
import { createChatServer } from "../adapters/api/chat-server.js";
import { composeChatPreview } from "./composition.js";

export async function startChatPreview(configPath: string, reauthorize: boolean) {
  const config = await loadAgentConfig(configPath);
  const model = await createModelProvider(config, reauthorize);
  const token = randomBytes(32).toString("base64url");
  const server = createChatServer(composeChatPreview(model), token);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") {
    server.close();
    throw new Error("Unable to start the preview API.");
  }
  return {
    url: `http://127.0.0.1:${address.port}/session/messages`,
    token,
    label: `${config.provider}/${config.model}`,
    close: () => server.close(),
  };
}
