import { readFile } from "node:fs/promises";

export type OpenAiConfig = {
  provider: "openai";
  model: string;
  auth: { type: "chatgpt-oauth" } | { type: "api-key"; env: string; endpoint?: string };
};

export type AgentConfig = OpenAiConfig | {
  provider: "mock";
  model: "echo";
  auth: { type: "none" };
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function loadAgentConfig(path: string): Promise<AgentConfig> {
  const source = await readFile(path, "utf8");
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error(`Invalid JSON in agent config: ${path}`);
  }
  if (!isObject(value) || typeof value.model !== "string" || !value.model.trim() || !isObject(value.auth)) {
    throw new Error("Agent config requires a provider, a nonempty model, and an auth object.");
  }
  const { provider, model, auth } = value;
  if (provider === "mock" && model === "echo" && auth.type === "none") {
    return { provider, model, auth: { type: "none" } };
  }
  if (provider === "openai" && auth.type === "chatgpt-oauth") {
    return { provider, model, auth: { type: "chatgpt-oauth" } };
  }
  if (provider === "openai" && auth.type === "api-key" &&
    typeof auth.env === "string" && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(auth.env) &&
    (auth.endpoint === undefined || typeof auth.endpoint === "string")) {
    return { provider, model, auth: {
      type: "api-key", env: auth.env,
      ...(auth.endpoint !== undefined ? { endpoint: auth.endpoint } : {}),
    } };
  }
  throw new Error("Use mock/echo with auth.type none, or openai with auth.type chatgpt-oauth or api-key (with auth.env).");
}
