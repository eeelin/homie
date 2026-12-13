import { HouseholdQueries } from "./household-queries.js";
import type { RecordLedger } from "../records/ledger.js";
import type { ContextBuilder } from "../agent/context-builder.js";
import type { ModelProvider } from "../agent/model-provider/index.js";
import { AgentLoop } from "../agent/agent-loop.js";
import type { Checkpoints } from "../agent/run-types.js";
import type { ToolGateway } from "../agent/tool-gateway.js";
import { RunCoordinator, type RunQueue } from "../agent/run-coordinator.js";
import { ChatSession, type ChatOperations } from "./chat-session.js";

export interface ApplicationPorts {
  queue: RunQueue;
  context: ContextBuilder;
  model: ModelProvider;
  tools: ToolGateway;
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

function composeAgent(ports: Pick<ApplicationPorts, "context" | "model" | "tools" | "checkpoints">): AgentLoop {
  return new AgentLoop(ports.context, ports.model, ports.tools, ports.checkpoints);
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
    tools: { available: async () => [], execute: async () => { throw new Error("This chat session has no tools."); } },
    checkpoints: { save: async () => { throw new Error("This chat session does not save checkpoints."); } },
  });
  return { send: message => session.send(agent, message), reset: () => session.reset() };
}
