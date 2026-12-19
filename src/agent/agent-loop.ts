import type { ContextBuilder } from "./context-builder.js";
import type { ToolObservation } from "#schema/agent/protocol/index.js";
import type { ModelProvider } from "./model-provider/index.js";
import type { ToolGateway } from "./tool-gateway.js";
import type { Checkpoints, Run, RunOutcome } from "./run-types.js";

export class AgentLoop {
  constructor(
    private readonly context: ContextBuilder,
    private readonly model: ModelProvider,
    private readonly tools: ToolGateway,
    private readonly checkpoints?: Checkpoints,
  ) {}

  async execute(run: Run, signal: AbortSignal): Promise<RunOutcome> {
    const observations: ToolObservation[] = [];
    for (let step = 0; step < run.modelStepLimit; step += 1) {
      signal.throwIfAborted();
      const context = await this.context.build(run, observations, signal);
      const tools = await this.tools.available(run);
      signal.throwIfAborted();
      const turn = await this.model.next({ ...context, tools }, signal);
      signal.throwIfAborted();
      if (turn.kind === "reply") return turn;
      // Without a checkpoint, a final tool call would have no consumer for its result.
      if (!this.checkpoints && step + 1 === run.modelStepLimit) break;
      const result = await this.tools.execute(run, turn.call, signal);
      if (result.kind === "waiting") return result;
      observations.push({ role: "tool", turn, value: result.value });
    }
    if (!this.checkpoints) throw new Error("Model step limit reached before a reply.");
    return { kind: "yield", checkpointRef: await this.checkpoints.save(run, observations, signal) };
  }
}
