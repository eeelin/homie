# Code Layout

Start with the [context map](architecture.md#bounded-contexts). Each folder
under `src/contexts` owns a business vocabulary and its public operations.
Introduce internal domain, application, and persistence files as concrete
behavior requires them.

| Directory | Responsibility |
| --- | --- |
| `contexts/access` | Principals, audiences, delegations, and approval requests. |
| `contexts/points` | The member ledger, including awards, corrections, and balance queries. |
| `contexts/records` | Extensible household record definitions and entries. |
| `contexts/tasks` | Commitments, progress, and completion criteria. |
| `contexts/memory` | Attributed and scoped preferences and instructions. |
| `agent` | Agent event envelope, session execution, scheduling, delivery, and delegation. |
| `adapters` | Chat integration and the Web and device query surface. |
| `app` | Wiring of the worker, model, tools, and business ports. |
| `shared` | Generic JSON representation. |

Follow the [composition root](../src/app/composition.ts) into the
[coordinator](../src/agent/runtime/worker/coordinator.ts) and
[agent loop](../src/agent/harness/run/loop.ts). The
[balance query](../src/adapters/api/queries.ts) shows a second path to the
same points context without model execution.

Run `npm ci` and `npm run typecheck` to check the scaffold.
See the [PostgreSQL requirements](postgres.md) for persistence implementation.
