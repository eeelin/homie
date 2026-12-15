import { HouseholdQueries } from "./household-queries.js";
import type { RecordLedger } from "#records/ledger.js";
import type { ContextBuilder } from "#agent/context-builder.js";
import type { ModelProvider } from "#agent/model-provider/index.js";
import { AgentLoop } from "#agent/agent-loop.js";
import type { Checkpoints } from "#agent/run-types.js";
import { createToolGateway, type ToolPolicy } from "#agent/tool-gateway.js";
import { ToolRegistry } from "#agent/tool-registry.js";
import { RunCoordinator, type RunQueue } from "#agent/run-coordinator.js";
import { ChatSession, type ChatOperations } from "./chat-session.js";

export interface ApplicationPorts {
  queue: RunQueue;
  context: ContextBuilder;
  model: ModelProvider;
  toolRegistry: ToolRegistry;
  toolPolicy: ToolPolicy;
  checkpoints: Checkpoints;
  ledger: RecordLedger;
}

export function composeApplication(ports: ApplicationPorts) {
  const agent = composeAgent(ports);
  return {
    worker: new RunCoordinator(ports.queue, agent),
    queries: new HouseholdQueries(ports.ledger),
  };
}

function composeAgent(ports: Omit<ApplicationPorts, "queue" | "ledger">): AgentLoop {
  const gateway = createToolGateway(ports.toolRegistry, ports.toolPolicy);
  return new AgentLoop(ports.context, ports.model, gateway, ports.checkpoints);
}

export function composeChat(model: ModelProvider): ChatOperations {
  const session = new ChatSession();
  const agent = composeAgent({
    context: { build: async () => ({
      instructions: ["You are Homie, a helpful household assistant. Reply in the user's language."],
      history: session.history,
      data: [],
    }) },
    model,
    toolRegistry: new ToolRegistry(),
    toolPolicy: {
      canDiscover: async () => false,
      canExecute: async () => false,
    },
    checkpoints: { save: async () => { throw new Error("This chat session does not save checkpoints."); } },
  });
  return { send: message => session.send(agent, message), reset: () => session.reset() };
}
