# Terminal chat and the local Gateway

Use Node.js 24. After [installing the CLI](../README.md#try-the-packaged-cli),
run these commands from any directory. For a source build, use
`node dist/src/cli/index.js` in place of `homie` after `pnpm run build`.

```sh
homie init
homie gateway start
homie gateway status
homie chat
```

The Gateway runs as a detached process under the current OS account.
It survives terminal exit. It has no automatic startup or crash supervisor.
During browser sign-in, `homie gateway status` reports `starting`. Finish
sign-in in the original terminal or run `homie gateway stop` to cancel
before starting again. Interrupting the startup CLI also cancels pending
sign-in. After a crash, wait for the ten-second lock to expire.
If an older alpha is waiting for browser sign-in without a control API,
let its three-minute callback timeout expire. Do not delete a live lock.

## Profile and configuration

The default profile is `~/.config/homie`. Set `HOMIE_HOME` to an absolute
path in each terminal to use an isolated profile. Keep the directory private
(mode 0700 on Unix). Initialization copies the bundled mock configuration to
`agent.json` only if missing. Start also initializes the profile. A second
start for the same profile fails.

Edit the profile configuration or start with `homie gateway start --config
agent.local.json` for a one-time override. Only startup reads the model settings
and environment. Stop and start the Gateway to change either. The CLI never
loads configuration from an arbitrary working directory.

## Session and API

Terminal clients of one profile share a single in-memory session.
[Weixin](weixin.md) uses a separate private session. Use `/exit`
to disconnect or `/reset` to erase the conversation for all terminal clients.
A Gateway restart clears history. Use separate profiles for separate users.

The Gateway binds to a random port on `127.0.0.1`. The owner-only
`gateway.json` contains the PID, port and a fresh bearer token for this process.
Keep it private. Every route requires this token. `GET /gateway` returns
the PID and provider/model label. `DELETE /gateway` stops the service.
`POST /session/messages` accepts `{"text":"Hello"}` and returns a text reply.
`DELETE /session/messages` clears the chat session. Concurrent messages,
reset and stop return HTTP 409 during an active turn. Retry once it completes.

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

Start `homie chat --trace` and ask `What day is it?`. The CLI writes JSON
trace events to stderr when the request completes. Replies stay on stdout. Tracing is off by default.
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

Stop the Gateway and run `homie gateway start --config agent.local.json`. Open the printed URL in a browser on the same
machine, sign in, and approve ChatGPT plan usage. Requests use the public
Responses API. Manage access and plan usage in
[ChatGPT settings](https://chatgpt.com/settings/usage).

Homie saves its registration and OAuth credentials in the owner-only
file `~/.config/homie/chatgpt-registration.json`. It reuses the authorization
across restarts and refreshes expiring tokens automatically. If the grant
expires or is revoked, stop the Gateway and run
`homie gateway start --config agent.local.json --reauthorize`.
An explicit `HOMIE_HOME` also relocates the registration file.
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
