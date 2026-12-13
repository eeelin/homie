import type { ToolDescriptor } from "../provider-types.js";

export function functionDefinition(tool: ToolDescriptor) {
  return { name: tool.name, description: tool.description, parameters: tool.inputSchema, strict: false };
}
