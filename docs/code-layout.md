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
| `gateway` | Server startup, composition, chat sessions, and household queries. |
| `gateway/api` | REST routes, authentication, and request and response validation. |
| `channels` | Channel contracts and Weixin iLink login, polling and delivery. |
| `cli` | Gateway process control and terminal chat over the REST API. |

Register private text channels in `src/channels/index.ts`. Each implementation
owns its credentials, login flow, sender checks and transport in
`src/channels/<id>/`. Put its wire and storage schemas in
`schema/channels/<id>/`. The Gateway creates a private session per registered
channel, serializes turns and exposes `channels[id]` in its status response.
The CLI dispatches commands through the same registry.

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

The [Gateway entry point](../src/gateway/index.ts) starts the API and wires its chat
operations through the [composition root](../src/gateway/composition.ts). Follow
the worker path into the
[run coordinator](../src/agent/run-coordinator.ts) and
[agent loop](../src/agent/agent-loop.ts). The
[balance query](../src/gateway/household-queries.ts) calls Records directly
through its scoped query interface.

Use Node.js 24 and the pnpm version pinned in `package.json`. If Corepack
is installed, run `corepack enable pnpm` to make the pinned version available.
Run `pnpm install --frozen-lockfile`, `pnpm run typecheck`, `pnpm run check:imports`
and `pnpm test` to verify the application locally.

## Tests and CI

Each command builds the TypeScript sources before running Node's test runner.
Use the package aliases in tests to load compiled modules.

| Suite | Location | Command |
| --- | --- | --- |
| Unit | Beside the module in `src/` or `schema/`, e.g. `src/agent/tool-gateway.test.mjs` | `pnpm run test:unit` |
| Integration | `test/integration/` for collaborating modules, including worker and provider flows | `pnpm run test:integration` |
| E2E | `test/e2e/` for user workflows such as terminal chat over REST | `pnpm run test:e2e` |

GitHub Actions runs static checks, package verification and three suites independently on
pull requests targeting `main` and pushes to `main`. Each new pull request
revision cancels its superseded run. Open **Test Results** in the PR checks
for the combined report and failure details. Each test job uploads a
`junit-<suite>` artifact retained for 14 days.
For same-repository pull requests, CI updates one summary comment. The
publishing job reads only uploaded reports and runs without a checkout.
Fork and Dependabot PRs skip publication because their tokens may be read-only.
Check each job if a build fails before it produces a report.

See the [PostgreSQL requirements](postgres.md) for persistence implementation.

## npm package

The CLI entry point is `src/cli/index.ts`. Run `pnpm run test:package` on
Linux or macOS with npm and tar. It runs `npm pack`, checks the file list,
installs a synthetic earlier version into a temporary global prefix, upgrades
to the candidate and exercises the installed executable outside the checkout.
It saves the tested archive under `test-results/package/`. CI retains that
archive in `homie-npm` for 14 days. Nothing is published to npm.

Packing rebuilds generated `dist/src/` and `dist/schema/` output and rejects
changes to the default mock configuration. Keep private files outside the
build directories. Use an explicit `--config` path with the installed CLI.
The separate [release workflow](releasing.md) publishes only on version tags.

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

## Tool registration and execution

Define TypeBox input and output schemas in `schema/agent/tools/` and handlers
in `src/agent/tools/`. Use a portable name such as `get_current_time`. The
[clock](../src/agent/tools/clock.ts) is a read-only example with an injectable
UTC time source. Register definitions once in a [registry](../src/agent/tool-registry.ts)
and pass it and a tool policy to application composition.

The [gateway](../src/agent/tool-gateway.ts) exposes only descriptors permitted
by the discovery policy. Execution rechecks visibility, validates arguments
and asks the policy about that specific call. Both checks use the trusted
household, actor and audience from the run. Domain services must still enforce
resource permissions at the point of access. Only validated values enter the
next model step. A waiting reference suspends the run.

The worker test uses `/tool get_current_time {}` with the mock provider and a
fixed clock. [Terminal chat](chat.md#try-the-clock) registers only the clock.
The [chat context builder](../src/agent/context-builder.ts) combines completed
messages, the current message event and this run's observations at each step.
The worker can checkpoint and yield when it runs out of model steps. Terminal
chat has no checkpoint store and reports step exhaustion to the caller.
