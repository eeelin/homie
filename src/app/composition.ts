import { HouseholdQueries } from "../adapters/api/queries.js";
import type { RecordLedger } from "../records/ledger.js";
import type { ContextBuilder } from "../agent/context-builder.js";
import type { ModelProvider } from "../agent/model-provider/provider.js";
import { AgentLoop } from "../agent/agent-loop.js";
import type { Checkpoints } from "../agent/run-types.js";
import type { ToolGateway } from "../agent/tool-gateway.js";
import { RunCoordinator, type RunQueue } from "../agent/run-coordinator.js";

export interface ApplicationPorts {
  queue: RunQueue;
  context: ContextBuilder;
  model: ModelProvider;
  tools: ToolGateway;
  checkpoints: Checkpoints;
  ledger: RecordLedger;
}

export function composeApplication(ports: ApplicationPorts) {
  const agent = new AgentLoop(ports.context, ports.model, ports.tools, ports.checkpoints);
  return {
    worker: new RunCoordinator(ports.queue, agent),
    queries: new HouseholdQueries(ports.ledger),
  };
}
