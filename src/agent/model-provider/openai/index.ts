import type { OpenAiConfig } from "#schema/agent/model-provider/openai.js";
import type { ModelProvider, ProviderStartup } from "../provider-types.js";
import { ChatCompletionsProvider } from "./chat-completions.js";
import { signInWithChatGpt } from "./chatgpt-auth.js";
import { ChatGptResponsesProvider } from "./chatgpt-responses.js";

export async function createOpenAiProvider(config: OpenAiConfig, startup: ProviderStartup): Promise<ModelProvider> {
  const { auth, model } = config;
  if (auth.type === "chatgpt-oauth") {
    await signInWithChatGpt(startup.directory, startup.reauthorize, startup.authorize);
    return new ChatGptResponsesProvider(model, () => signInWithChatGpt(startup.directory));
  }
  const apiKey = process.env[auth.env]?.trim();
  if (!apiKey) throw new Error(`Set ${auth.env} to the API key for the configured provider.`);
  return new ChatCompletionsProvider(auth.endpoint ?? "https://api.openai.com/v1/chat/completions", model, apiKey);
}
