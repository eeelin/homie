import { ClockInputSchema, ClockOutputSchema } from "#schema/agent/tools/clock.js";
import type { ToolDefinition } from "../tool-registry.js";

export function clockTool(now = () => new Date()): ToolDefinition<typeof ClockInputSchema, typeof ClockOutputSchema> {
  return {
    name: "get_current_time",
    description: "Read the current UTC date and time as an ISO 8601 timestamp.",
    inputSchema: ClockInputSchema,
    outputSchema: ClockOutputSchema,
    async execute() {
      return { kind: "value", value: { utc: now().toISOString() } };
    },
  };
}
