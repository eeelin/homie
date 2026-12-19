import type { Run } from "./run-types.js";

const messages = {
  deadline: "Run deadline exceeded.",
  tool_timeout: "Tool execution timed out.",
  step_limit: "Model step limit reached before a reply.",
};

export class RunLimitError extends Error {
  constructor(readonly reason: keyof typeof messages) {
    super(messages[reason]);
  }
}

export class RunBudget {
  constructor(private readonly run: Run, private readonly parent: AbortSignal) {
    if (!Number.isSafeInteger(run.modelStepLimit) || run.modelStepLimit < 1 ||
        !Number.isSafeInteger(run.deadlineAt)) throw new Error("Invalid run limits.");
  }

  // Bound the wait even when an adapter ignores its cancellation signal.
  async wait<T>(operation: (signal: AbortSignal) => Promise<T>, toolTimeoutMs?: number): Promise<T> {
    this.parent.throwIfAborted();
    const remaining = this.run.deadlineAt - Date.now();
    if (remaining <= 0) throw new RunLimitError("deadline");
    const toolLimited = toolTimeoutMs !== undefined && toolTimeoutMs < remaining;
    const timeout = toolLimited ? toolTimeoutMs : remaining;
    if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2_147_483_647) {
      throw new Error("Invalid execution timeout.");
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([this.parent, controller.signal]);
    const failure = new RunLimitError(toolLimited ? "tool_timeout" : "deadline");
    const started = performance.now();
    const timer = setTimeout(() => controller.abort(failure), timeout);
    let onAbort: (() => void) | undefined;
    const pending = new Promise<T>((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      operation(signal).then(resolve, reject);
    });
    try {
      const value = await pending;
      signal.throwIfAborted();
      if (performance.now() - started >= timeout) throw failure;
      return value;
    } finally {
      clearTimeout(timer);
      if (onAbort) signal.removeEventListener("abort", onAbort);
    }
  }
}
