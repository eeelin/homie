import { HouseholdQueries } from "../entrypoints/api/queries.js";
import type { Records } from "../domain/records/records.js";
import type { ContextBuilder } from "../harness/context/builder.js";
import type { ModelProvider } from "../harness/model/provider.js";
import { AgentLoop } from "../harness/run/loop.js";
import type { Checkpoints } from "../harness/run/contract.js";
import type { ToolGateway } from "../harness/tools/gateway.js";
import { RunCoordinator, type RunQueue } from "../runtime/worker/coordinator.js";

export interface ApplicationPorts {
  queue: RunQueue;
  context: ContextBuilder;
  model: ModelProvider;
  tools: ToolGateway;
  checkpoints: Checkpoints;
  records: Records;
}

export function composeApplication(ports: ApplicationPorts) {
  const agent = new AgentLoop(ports.context, ports.model, ports.tools, ports.checkpoints);
  return {
    worker: new RunCoordinator(ports.queue, agent),
    queries: new HouseholdQueries(ports.records),
  };
}
