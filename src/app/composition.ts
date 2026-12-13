import { HouseholdQueries } from "../adapters/api/queries.js";
import type { RecordLedger } from "../records/ledger.js";
import type { ContextBuilder } from "../agent/context-builder.js";
import type { ModelProvider } from "../agent/model-provider/index.js";
import { AgentLoop } from "../agent/agent-loop.js";
import type { Checkpoints } from "../agent/run-types.js";
import type { ToolGateway } from "../agent/tool-gateway.js";
import { RunCoordinator, type RunQueue } from "../agent/run-coordinator.js";
import { PreviewSession } from "./preview-session.js";
import type { ChatMessage } from "../../schema/agent/api/chat.js";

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

export function composeChatPreview(model: ModelProvider) {
  const session = new PreviewSession();
  const agent = composeAgent({
    context: { build: async () => ({
      instructions: ["You are Homie, a helpful household assistant. Reply in the user's language."],
      history: session.history,
      data: [],
    }) },
    model,
    tools: { available: async () => [], execute: async () => { throw new Error("Tools are unavailable in this preview."); } },
    checkpoints: { save: async () => { throw new Error("Checkpoints are unavailable in this preview."); } },
  });
  return { send: (message: ChatMessage) => session.send(agent, message), reset: () => session.reset() };
}
