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
