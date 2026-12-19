# Terminal Chat

Use Node.js 24. After [installing the archive](../README.md#try-the-packaged-cli),
run `homie chat` from any directory. For the commands below, replace
`pnpm run chat` with `homie chat` when using the installed CLI.

From a source checkout, run `pnpm install --frozen-lockfile`, then start
chatting without credentials.

```sh
pnpm run chat
```

The bundled `agent.json` selects the mock provider. Homie only loads a file
from your working directory when you explicitly pass `--config`. Its `echo` model
normally echoes your input and shows the conversation turn count. Use an ignored
`agent.local.json` in a checkout for local settings and select it with
`pnpm run chat --config agent.local.json`.

Type `/reset` to clear the conversation or `/exit` to quit. History lives in the
current process. Text messages run through the Agent loop.

The CLI starts the app's REST API on a temporary loopback port and uses a
per-process bearer token. `POST /session/messages` accepts `{"text":"Hello"}`
and returns a JSON reply. `DELETE /session/messages` clears the chat session
and returns HTTP 204. TypeBox defines the message, reply, and error shapes in
`schema/agent/api/chat.ts`. The API closes when the CLI exits.

## Try the clock

Ask `What day is it?` in the default chat. The mock recognizes this English
question, requests `get_current_time`, then formats the returned UTC timestamp
as a weekday in the host time zone. Type `/tool get_current_time {}` to see
the UTC result directly. These are deterministic mock behaviors.

With an OpenAI configuration, ask in your own language. The model receives
the clock description and the host time zone and decides when to call it.
Only the local private session has access to the read-only clock.

Each message has a 30-second budget across up to four model calls. A final
tool request without a reply ends the turn with an error before executing
that tool. Only completed question and answer pairs enter session history.
Tool observations stay with the current request.

## Inspect a run

Start `pnpm run chat --trace` and ask `What day is it?`. The CLI writes JSON
trace events to stderr. Replies stay on stdout. Tracing is off by default.
A successful mock run emits the following sequence.

```text
run.start
model.start  step 1
tool.start   step 1  get_current_time
tool.end     step 1
model.start  step 2
run.end      step 2  reply
```

Each event includes a run UUID, a step number and elapsed milliseconds.
The start event can include the internal event UUID. The run and step
identify a tool attempt. Only advertised names appear. Trace events exclude
messages, model call IDs, tool arguments, results, provider state, access
scopes and raw errors. Ordinary CLI diagnostics also use stderr, so review
any captured output before sharing it.

Terminal chat allows 5 seconds per tool call within the overall 30-second
deadline. Look for `step_limit`, `deadline`, `tool_timeout`, `cancelled` or
`error` on an unsuccessful run. The harness signals cancellation and stops
waiting for asynchronous work. A handler that ignores cancellation can
continue running. Mutating handlers must check authorization and ownership
before committing effects.

## ChatGPT plan sign-in

Create `agent.local.json` with the following settings and replace
`your-model-slug` with a model enabled for your ChatGPT account.

```json
{
  "provider": "openai",
  "model": "your-model-slug",
  "auth": { "type": "chatgpt-oauth" }
}
```

Run `pnpm run chat --config agent.local.json`. Open the printed URL in a browser on the same
machine, sign in, and approve ChatGPT plan usage. Requests use the public
Responses API. Manage access and plan usage in
[ChatGPT settings](https://chatgpt.com/settings/usage).

Homie saves its registration and OAuth credentials in the owner-only
file `~/.config/homie/chatgpt-registration.json`. It reuses the authorization
across restarts and refreshes expiring tokens automatically. If the grant
expires or is revoked, Homie prompts for authorization again when refresh
fails with `invalid_grant`. To explicitly sign in again, run
`pnpm run chat --config agent.local.json --reauthorize`.
This mode is intended for local personal use and requires an eligible plan.
See [OpenAI's sign-in guide](https://developers.openai.com/siwc/token-sharing-open-source).

## API key

Use this configuration for Chat Completions and set the environment variable
named by `auth.env`. The JSON references the variable without storing its value.

```json
{
  "provider": "openai",
  "model": "your-model-id",
  "auth": { "type": "api-key", "env": "OPENAI_API_KEY" }
}
```

Set `auth.endpoint` to override the full Chat Completions URL.
