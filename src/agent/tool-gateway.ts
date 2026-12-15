import { Value } from "@sinclair/typebox/value";
import type { AccessScope } from "#access/scope.js";
import {
  ToolCallSchema, ToolResultSchema, type ToolCall, type ToolDescriptor, type ToolResult,
} from "#schema/agent/protocol/index.js";
import type { Run } from "./run-types.js";
import type { ToolRegistry } from "./tool-registry.js";

export interface ToolPolicy {
  canDiscover(scope: AccessScope, name: string): Promise<boolean>;
  canExecute(scope: AccessScope, call: ToolCall): Promise<boolean>;
}

export interface ToolGateway {
  available(run: Run): Promise<readonly ToolDescriptor[]>;
  execute(run: Run, call: ToolCall, signal: AbortSignal): Promise<ToolResult>;
}

export function createToolGateway(registry: ToolRegistry, policy: ToolPolicy): ToolGateway {
  return {
    async available({ event }) {
      const allowed: ToolDescriptor[] = [];
      for (const descriptor of registry.descriptors()) {
        if (await policy.canDiscover(event.scope, descriptor.name) === true) allowed.push(descriptor);
      }
      return allowed;
    },

    async execute({ event: { scope } }, request, signal) {
      signal.throwIfAborted();
      if (!Value.Check(ToolCallSchema, request)) throw new Error("Invalid tool call.");
      const call = structuredClone(request);
      const tool = registry.lookup(call.name);
      if (!tool || await policy.canDiscover(scope, call.name) !== true) throw new Error("Tool unavailable.");
      if (!Value.Check(tool.inputSchema, call.input)) throw new Error("Invalid tool input.");
      if (await policy.canExecute(scope, call) !== true) throw new Error("Tool unavailable.");
      signal.throwIfAborted();
      const result = await tool.execute(scope, call.input, signal);
      signal.throwIfAborted();
      if (!Value.Check(ToolResultSchema, result) ||
          (result.kind === "value" && !Value.Check(tool.outputSchema, result.value))) {
        throw new Error("Invalid tool result.");
      }
      return result;
    },
  };
}
