# Code Layout

`src/` contains the Homie application. Its business modules sit directly under
the source directory. See the [context map](architecture.md#bounded-contexts)
for their ownership and consistency rules.

| Server directory | Responsibility |
| --- | --- |
| `access` | Principals, audiences, delegations, and approval requests. |
| `records` | Record definitions, entries, and numeric ledgers. |
| `tasks` | Commitments, progress, and completion criteria. |
| `agent` | Events, execution, scheduling, delivery, and delegation. |
| `agent/memory.ts` | Attributed and scoped preferences and instructions used during agent execution. |
| `app` | Server startup, composition, chat sessions, and household queries. |
| `app/api` | REST routes, authentication, and request and response validation. |
| `app/channels` | External chat channel integration contracts. |
| `cli` | Terminal input and output over the REST API. |

Agent modules use descriptive filenames in a flat directory. The
`agent/model-provider/index.ts` exports the model interface and factory.
The `mock/` and `openai/` directories own their implementations and
authentication. Agent configuration comes from `agent.json` or a JSON file
selected with `--config`.

Runtime schemas live in the top-level `schema/` directory, organized by
domain. `schema/agent/config.ts` composes the provider schemas from
`schema/agent/model-provider/`. TypeBox supplies both runtime validation and
TypeScript types. The loader in `src/agent/config.ts` reads and validates JSON.

Use relative imports inside a module and the package import aliases for
cross-module references. For example, use `#agent/agent-loop.js` and
`#schema/agent/api/chat.js`. Node resolves the aliases to built files and
TypeScript resolves the corresponding sources through `rootDir` and
`outDir`. Keep the `.js` extension in import specifiers.

Run `pnpm run check:imports` to check all TypeScript sources under `src/`
and `schema/`. Enable the local pre-commit hook by running
`git config --local core.hooksPath .githooks` after installing dependencies.
The hook checks staged TypeScript files. CI checks the full tree.

Browser code will live under `apps/web/` when the first Web feature is added.
Web and device clients call the authorized server API and use its published
request and response shapes. Server modules own authorization, model calls,
and persistence.

The [app entry point](../src/app/index.ts) starts the API and wires its chat
operations through the [composition root](../src/app/composition.ts). Follow
the worker path into the
[run coordinator](../src/agent/run-coordinator.ts) and
[agent loop](../src/agent/agent-loop.ts). The
[balance query](../src/app/household-queries.ts) calls Records directly
through its scoped query interface.

Use Node.js 24 and the pnpm version pinned in `package.json`. If Corepack
is installed, run `corepack enable pnpm` to make the pinned version available.
Run `pnpm install --frozen-lockfile`, `pnpm run typecheck`, and
`pnpm run test:e2e` to verify the application locally. GitHub Actions runs
the same checks on pull requests targeting `main` and on pushes to `main`.
Each new pull request revision cancels its superseded run. Open **E2E Test Results** in the PR checks for failure details.
For same-repository pull requests, CI updates one summary comment. The
publishing job reads only the uploaded report and runs without a checkout.
Fork and Dependabot PRs skip publication because their tokens may be read-only.
The raw `e2e-junit` artifact remains available for 14 days. If the build fails
before tests run, inspect the CI log and check the revision on any earlier report.

See the [PostgreSQL requirements](postgres.md) for persistence implementation.

## Tool calling protocol

A provider returns either a reply or one tool request per model step. A
completed observation pairs the original turn with its JSON result so the
context builder and checkpoints retain the call ID, name and arguments
together. Only the normalized call reaches the gateway. Treat provider
continuations as private run state and exclude them from logs and user replies.

The [protocol schemas](../schema/agent/protocol/) define
tools, turns, messages and context. They share a [JSON value schema](../schema/shared/json.ts).
Import the schemas and their derived types from `#schema/agent/protocol/index.js`.
The provider interface in `src/` describes how to request the next turn.
Providers own authentication, endpoints and streaming. The functions in
`src/agent/model-provider/codecs/` convert between the agent protocol and each
API format. Group codecs by provider and API version under
`codecs/<provider>/<version>/`. The OpenAI v1 entry point exports
`chat-completions.ts` and `responses.ts`. Both use the local `tools.ts`.
A compatible provider can reuse those functions with its own
provider ID so private replay items stay with their issuer. A new API format
needs its own conversion. Pass native object arguments directly to
`parseToolTurn` and decode JSON strings only when the API requires it.
Tool execution remains behind the agent's tool gateway.
Use portable function names such as
`records_query`. The gateway owns tool-specific validation and authorization.
The mock recognizes `/tool clock {"zone":"UTC"}` only when the caller supplies
a matching descriptor. The terminal chat currently supplies no tools.
