import { HouseholdQueries } from "../adapters/api/queries.js";
import type { RecordLedger } from "../contexts/records/ledger.js";
import type { ContextBuilder } from "../agent/harness/context/builder.js";
import type { ModelProvider } from "../agent/harness/model/provider.js";
import { AgentLoop } from "../agent/harness/run/loop.js";
import type { Checkpoints } from "../agent/harness/run/contract.js";
import type { ToolGateway } from "../agent/harness/tools/gateway.js";
import { RunCoordinator, type RunQueue } from "../agent/runtime/worker/coordinator.js";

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
