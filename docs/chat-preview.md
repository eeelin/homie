# Terminal Chat Preview

Use Node.js 24 and run `pnpm install --frozen-lockfile`. Start the preview without credentials:

```sh
pnpm run chat
```

The default `agent.json` selects the mock provider and its `echo` model. Mock
replies echo your input and show the conversation turn count. Use an ignored
`agent.local.json` for local settings and select it with
`pnpm run chat --config agent.local.json`.

Type `/reset` to clear the conversation or `/exit` to quit. History lives in the
current process. This preview covers text conversation through the Agent loop.

The CLI starts the app's REST API on a temporary loopback port and uses a
per-process bearer token. `POST /session/messages` accepts `{"text":"Hello"}`
and returns a JSON reply. `DELETE /session/messages` clears the preview session
and returns HTTP 204. TypeBox defines the message, reply, and error shapes in
`schema/agent/api/chat.ts`. The API closes when the CLI exits.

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

The preview saves its registration and OAuth credentials in the owner-only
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
