# Homie

Homie is a household agent. This repository currently contains a TypeScript
architecture scaffold for review. See the [core architecture](docs/architecture.md).

| Directory | Responsibility |
| --- | --- |
| `src/core` | Shared event, actor, audience, and payload types. |
| `src/harness` | Context assembly, model port, bounded agent loop, and tool gateway. |
| `src/domain` | Records, tasks, memory, and approvals. |
| `src/runtime` | Inbox, run coordination, timers, delivery, and delegation. |
| `src/entrypoints` | Chat adapter contract and shared Web and device queries. |
| `src/infrastructure` | Persistence adapter and migration boundary. |
| `src/app` | Composition of the worker and query service using injected ports. |

Start with `src/app/composition.ts`, then follow `RunCoordinator` into
`AgentLoop`. The loop asks the context builder for scoped inputs and the
gateway for available tools. It returns an outcome to the coordinator rather
than posting directly to chat.

The scaffold does not start a server, connect to a model or database, or
implement authorization and durable execution. In particular, single-run
ownership, checkpoint recovery, and idempotent commits are requirements for
the runtime adapters, not guarantees supplied by the interfaces alone.

Run `npm ci` followed by `npm run typecheck` to check the scaffold.
