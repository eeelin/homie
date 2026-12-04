# Code Layout

`src/server/` contains the backend. Its business modules sit directly under
the server directory. See the [context map](architecture.md#bounded-contexts)
for their ownership and consistency rules.

| Server directory | Responsibility |
| --- | --- |
| `access` | Principals, audiences, delegations, and approval requests. |
| `records` | Record definitions, entries, and numeric ledgers. |
| `tasks` | Commitments, progress, and completion criteria. |
| `agent` | Events, execution, scheduling, delivery, and delegation. |
| `agent/memory` | Attributed and scoped preferences and instructions used during agent execution. |
| `adapters` | Chat integration and the API query surface for Web and devices. |
| `app` | Wiring of server components and their ports. |
| `shared` | Generic JSON representation used by server modules. |

Browser code will live under `src/web/` when the first Web feature is added.
Web and device clients call the authorized server API and use its published
request and response shapes. Server modules own authorization, model calls,
and persistence.

Follow the [composition root](../src/server/app/composition.ts) into the
[run coordinator](../src/server/agent/runtime/worker/coordinator.ts) and
[agent loop](../src/server/agent/harness/run/loop.ts). The
[balance query](../src/server/adapters/api/queries.ts) calls Records directly
through its scoped query interface.

Run `npm ci` and `npm run typecheck` to check the scaffold.
See the [PostgreSQL requirements](postgres.md) for persistence implementation.
