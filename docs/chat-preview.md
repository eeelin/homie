# Terminal Chat Preview

Use Node.js 24 and run `npm ci`. Start the preview without credentials:

```sh
npm run chat -- --mock
```

Mock replies echo your input and show the conversation turn count. For real
replies, set `HOMIE_MODEL_URL` to your provider's full Chat Completions endpoint,
set `HOMIE_MODEL` to a model available there, and set `HOMIE_API_KEY` if required.
Then run `npm run chat`. The provider receives the conversation history.

Type `/reset` to clear the conversation or `/exit` to quit. History lives in the
current process. This preview covers text conversation through the Agent loop.

## ChatGPT plan sign-in

Set `HOMIE_MODEL` to a model enabled for your ChatGPT account and run
`npm run chat -- --chatgpt`. Open the printed URL in a browser on the same
machine, sign in, and approve ChatGPT plan usage. Requests use the public
Responses API. Manage access and plan usage in
[ChatGPT settings](https://chatgpt.com/settings/usage).

The preview saves the host and client registration under
`~/.config/homie/chatgpt-registration.json`. The access token stays in memory.
On restart or token expiration, start chat again and authorize in the browser.
This mode is intended for local personal use and requires an eligible plan.
See [OpenAI's sign-in guide](https://developers.openai.com/siwc/token-sharing-open-source).
