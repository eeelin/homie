import type { ContextBuilder } from "./context-builder.js";
import type { ToolObservation } from "#schema/agent/protocol/index.js";
import type { ModelProvider } from "./model-provider/index.js";
import type { ToolGateway } from "./tool-gateway.js";
import type { Checkpoints, Run, RunOutcome } from "./run-types.js";
import { RunBudget, RunLimitError } from "./run-limits.js";
import { failureOutcome, RunTracer, type TraceSink } from "./run-trace.js";

export class AgentLoop {
  constructor(
    private readonly context: ContextBuilder,
    private readonly model: ModelProvider,
    private readonly tools: ToolGateway,
    private readonly checkpoints?: Checkpoints,
    private readonly trace?: TraceSink,
  ) {}

  async execute(run: Run, signal: AbortSignal): Promise<RunOutcome> {
    const trace = new RunTracer(run.id, this.trace);
    const observations: ToolObservation[] = [];
    let step = 0;
    function finish(outcome: RunOutcome) {
      trace.emit(step, { event: "run.end", outcome: outcome.kind });
      return outcome;
    }
    trace.start(run.event.id);
    try {
      const budget = new RunBudget(run, signal);
      while (step < run.modelStepLimit) {
        step++;
        const context = await budget.wait(s => this.context.build(run, observations, s));
        const tools = await budget.wait(() => this.tools.available(run));
        trace.emit(step, { event: "model.start" });
        const turn = await budget.wait(s => this.model.next({ ...context, tools }, s));
        if (turn.kind === "reply") return finish(turn);
        if (!this.checkpoints && step === run.modelStepLimit) break;

        // Never log an unrecognized name supplied by the model.
        const tool = tools.find(item => item.name === turn.call.name);
        trace.emit(step, { event: "tool.start", ...(tool && { tool: tool.name }) });
        const result = await budget.wait(s => this.tools.execute(run, turn.call, s), run.toolTimeoutMs ?? 5_000);
        trace.emit(step, { event: "tool.end" });
        if (result.kind === "waiting") return finish(result);
        observations.push({ role: "tool", turn, value: result.value });
      }
      const checkpoints = this.checkpoints;
      if (!checkpoints) throw new RunLimitError("step_limit");
      const checkpointRef = await budget.wait(s => checkpoints.save(run, observations, s));
      return finish({ kind: "yield", checkpointRef });
    } catch (error) {
      trace.emit(step, { event: "run.end", outcome: failureOutcome(error, signal) });
      throw error;
    }
  }
}
