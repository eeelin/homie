import { readFile } from "node:fs/promises";
import { Value } from "@sinclair/typebox/value";
import { AgentConfigSchema, type AgentConfig } from "../../schema/agent/config.js";

export async function loadAgentConfig(path: string): Promise<AgentConfig> {
  const source = await readFile(path, "utf8");
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error(`Invalid JSON in agent config: ${path}`);
  }
  if (!Value.Check(AgentConfigSchema, value)) {
    throw new Error(`Invalid agent config in ${path}. Use mock/echo with auth.type none, or openai with auth.type chatgpt-oauth or api-key (with auth.env).`);
  }
  return value;
}
