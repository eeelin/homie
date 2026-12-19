import { randomUUID } from "node:crypto";
import { Value } from "@sinclair/typebox/value";
import { TraceIdSchema, RunTraceSchema, type RunTrace } from "#schema/agent/run-trace.js";
import { RunLimitError } from "./run-limits.js";

export type TraceSink = (event: RunTrace) => void;
type Detail<T> = T extends RunTrace ? Omit<T, "step" | "elapsedMs" | "runId"> : never;
type Outcome = Extract<RunTrace, { event: "run.end" }>["outcome"];

export function failureOutcome(error: unknown, signal: AbortSignal): Outcome {
  if (error instanceof RunLimitError) return error.reason;
  if (signal.aborted) return signal.reason?.name === "TimeoutError" ? "deadline" : "cancelled";
  return "error";
}

export class RunTracer {
  private readonly started = performance.now();
  private readonly runId: string;

  constructor(id: string, private readonly sink?: TraceSink) {
    // Imported run identifiers may contain channel or member data.
    this.runId = Value.Check(TraceIdSchema, id) ? id : randomUUID();
  }

  start(eventId: string): void {
    this.emit(0, { event: "run.start", ...(Value.Check(TraceIdSchema, eventId) && { eventId }) });
  }

  emit(step: number, detail: Detail<RunTrace>): void {
    if (!this.sink) return;
    try {
      const entry = { runId: this.runId, elapsedMs: Math.floor(performance.now() - this.started), step, ...detail };
      if (Value.Check(RunTraceSchema, entry)) {
        void Promise.resolve(this.sink(entry)).catch(() => undefined);
      }
    } catch {
      // Diagnostics must never change a run's outcome.
    }
  }
}
