import type { Json } from "../../contracts/json.js";

export interface JobRequest {
  id: string;
  taskId: string;
  delegationId: string;
  inputRefs: readonly string[];
  execution: { kind: "deterministic"; handler: string } | {
    kind: "subagent";
    profile: string;
    allowedReadTools: readonly string[];
  };
}

export interface JobResult {
  jobId: string;
  status: "succeeded" | "failed";
  outputRef: string;
}

export interface Jobs {
  enqueue(request: JobRequest): Promise<string>;
}

export interface JobExecutor {
  execute(request: JobRequest, signal: AbortSignal): Promise<Json>;
}
