# Code Layout

The top-level source directories separate responsibilities. The two execution
layers answer different questions: runtime decides when work runs; the harness
decides how a model-assisted run executes.

| Directory | What belongs here |
| --- | --- |
| `src/app` | Assembly of the worker and query service from injected implementations. |
| `src/entrypoints` | Chat input and output contracts, and the query surface shared by Web and devices. |
| `src/runtime` | Event admission, run scheduling, timers, delivery, and background jobs. |
| `src/harness` | Scoped context assembly, model calls, and tool mediation inside one run. |
| `src/domain` | Household capabilities: records, tasks, memory, and approvals. Each module owns its own contracts. |
| `src/contracts` | Data structures exchanged across layers: events, actor and audience scope, and JSON values. This directory contains types only and does not own business behavior. |

Database adapters will implement the relevant ports under
`src/infrastructure/postgres/`; see the [persistence requirements](postgres.md).

To review execution flow, start at [application composition](../src/app/composition.ts).
The [run coordinator](../src/runtime/worker/coordinator.ts) claims and finishes
work. It delegates one run to the [agent loop](../src/harness/run/loop.ts),
which assembles context, calls the model, and routes tool requests through the
gateway. Web and device balance queries use the records port without starting
an agent run.

Run `npm ci` and `npm run typecheck` to verify the scaffold. It does not start a
server or connect to live services. Runtime ownership, authorization, and
recovery remain implementation requirements.
