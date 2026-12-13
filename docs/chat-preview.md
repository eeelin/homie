# Terminal Chat Preview

Use Node.js 24 and run `pnpm install --frozen-lockfile`. Start the preview without credentials:

```sh
pnpm run chat --mock
```

Mock replies echo your input and show the conversation turn count. For real
replies, set `HOMIE_MODEL_URL` to your provider's full Chat Completions endpoint,
set `HOMIE_MODEL` to a model available there, and set `HOMIE_API_KEY` if required.
Then run `pnpm run chat`. The provider receives the conversation history.

Type `/reset` to clear the conversation or `/exit` to quit. History lives in the
current process. This preview covers text conversation through the Agent loop.

## ChatGPT plan sign-in

Set `HOMIE_MODEL` to a model enabled for your ChatGPT account and run
`pnpm run chat --chatgpt`. Open the printed URL in a browser on the same
machine, sign in, and approve ChatGPT plan usage. Requests use the public
Responses API. Manage access and plan usage in
[ChatGPT settings](https://chatgpt.com/settings/usage).

The preview saves its registration and OAuth credentials in the owner-only
file `~/.config/homie/chatgpt-registration.json`. It reuses the authorization
across restarts and refreshes expiring tokens automatically. If the grant
expires or is revoked, Homie prompts for authorization again when refresh
fails with `invalid_grant`. To explicitly sign in again, run
`pnpm run chat --chatgpt --reauthorize`.
This mode is intended for local personal use and requires an eligible plan.
See [OpenAI's sign-in guide](https://developers.openai.com/siwc/token-sharing-open-source).
