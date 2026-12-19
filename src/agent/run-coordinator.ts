import { RunLimitError } from "./run-limits.js";
import type { Run, RunOutcome } from "./run-types.js";

export interface RunQueue {
  claimNext(now: number): Promise<Run | null>;
  finish(run: Run, outcome: RunOutcome): Promise<void>;
  fail(run: Run, reason: "deadline" | "execution_error"): Promise<void>;
}

export interface RunExecutor {
  execute(run: Run, signal: AbortSignal): Promise<RunOutcome>;
}

export class RunCoordinator {
  constructor(private readonly queue: RunQueue, private readonly executor: RunExecutor) {}

  async tick(): Promise<boolean> {
    const run = await this.queue.claimNext(Date.now());
    if (!run) return false;
    const signal = AbortSignal.timeout(Math.max(0, run.deadlineAt - Date.now()));
    let outcome: RunOutcome;
    try {
      signal.throwIfAborted();
      outcome = await this.executor.execute(run, signal);
      signal.throwIfAborted();
    } catch (error) {
      const expired = signal.aborted || (error instanceof RunLimitError && error.reason === "deadline");
      await this.queue.fail(run, expired ? "deadline" : "execution_error");
      return true;
    }
    await this.queue.finish(run, outcome);
    return true;
  }
}
