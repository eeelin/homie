import type { ToolDescriptor } from "#schema/agent/protocol/index.js";

export function functionDefinition(tool: ToolDescriptor) {
  return { name: tool.name, description: tool.description, parameters: tool.inputSchema, strict: false };
}
