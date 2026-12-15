import { TypeGuard, type Static, type TObject, type TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { AccessScope } from "#access/scope.js";
import { ToolDescriptorSchema, type ToolDescriptor, type ToolResult } from "#schema/agent/protocol/index.js";

export interface ToolDefinition<Input extends TObject, Output extends TSchema> {
  name: string;
  description: string;
  inputSchema: Input;
  outputSchema: Output;
  execute(scope: AccessScope, input: Static<Input>, signal: AbortSignal): Promise<ToolResult<Output>>;
}

interface RegisteredTool {
  descriptor: ToolDescriptor;
  definition: {
    inputSchema: TObject;
    outputSchema: TSchema;
    execute(scope: AccessScope, input: Static<TObject>, signal: AbortSignal): Promise<unknown>;
  };
}

export class ToolRegistry {
  private readonly tools = new Map<string, RegisteredTool>();

  register<Input extends TObject, Output extends TSchema>(definition: ToolDefinition<Input, Output>): void {
    const { name, description, inputSchema } = definition;
    if (this.tools.has(name)) throw new Error("Duplicate tool name.");
    if (!TypeGuard.IsObject(inputSchema) || !TypeGuard.IsSchema(definition.outputSchema)) {
      throw new Error("Invalid tool schema.");
    }
    const descriptor = { name, description, inputSchema };
    if (!Value.Check(ToolDescriptorSchema, descriptor)) throw new Error("Invalid tool descriptor.");
    this.tools.set(name, { descriptor, definition });
  }

  descriptors(): ToolDescriptor[] {
    return Array.from(this.tools.values(), tool => structuredClone(tool.descriptor));
  }

  lookup(name: string) {
    return this.tools.get(name)?.definition;
  }
}
