import { HouseholdQueries } from "./household-queries.js";
import type { RecordLedger } from "#records/ledger.js";
import { ChatContextBuilder, type ContextBuilder } from "#agent/context-builder.js";
import type { ModelProvider } from "#agent/model-provider/index.js";
import { AgentLoop } from "#agent/agent-loop.js";
import type { TraceSink } from "#agent/run-trace.js";
import type { Checkpoints } from "#agent/run-types.js";
import { createToolGateway, type ToolPolicy } from "#agent/tool-gateway.js";
import { clockTool } from "#agent/tools/clock.js";
import { ToolRegistry } from "#agent/tool-registry.js";
import { RunCoordinator, type RunQueue } from "#agent/run-coordinator.js";
import { ChatSession, type ChatOperations } from "./chat-session.js";

interface AgentPorts {
  trace?: TraceSink;
  context: ContextBuilder;
  model: ModelProvider;
  toolRegistry: ToolRegistry;
  toolPolicy: ToolPolicy;
}

export interface ApplicationPorts extends AgentPorts {
  queue: RunQueue;
  checkpoints: Checkpoints;
  ledger: RecordLedger;
}

export function composeApplication(ports: ApplicationPorts) {
  const agent = composeAgent(ports, ports.checkpoints);
  return {
    worker: new RunCoordinator(ports.queue, agent),
    queries: new HouseholdQueries(ports.ledger),
  };
}

function composeAgent(ports: AgentPorts, checkpoints?: Checkpoints): AgentLoop {
  const gateway = createToolGateway(ports.toolRegistry, ports.toolPolicy);
  return new AgentLoop(ports.context, ports.model, gateway, checkpoints, ports.trace);
}

interface ChatOptions {
  memberId?: "local" | `channel:${string}`;
  now?: () => Date;
  trace?: TraceSink;
}

export function composeChat(model: ModelProvider, options: ChatOptions = {}): ChatOperations {
  const memberId = options.memberId ?? "local";
  const session = new ChatSession(memberId);
  const toolRegistry = new ToolRegistry();
  const clock = clockTool(options.now);
  toolRegistry.register(clock);
  const toolPolicy: ToolPolicy = {
    canDiscover: async ({ householdId, actor, audience }, name) =>
      name === clock.name && householdId === "local" &&
      actor.kind === "member" && actor.memberId === memberId &&
      audience.kind === "private" && audience.memberId === actor.memberId,
    canExecute: async (_, call) => call.name === clock.name,
  };
  const agent = composeAgent({
    ...(options.trace && { trace: options.trace }),
    context: new ChatContextBuilder(session.history),
    model,
    toolRegistry,
    toolPolicy,
  });
  return { send: (message, signal) => session.send(agent, message, signal), reset: () => session.reset() };
}
