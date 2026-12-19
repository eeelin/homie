# Homie

Homie is a household agent in early development. The goal is to let family
members manage shared records and follow up on tasks through chat.

Today you can run a single-user terminal chat with a mock or OpenAI model,
try the read-only clock tool and inspect a run trace. The CLI starts a local
API and stops it on exit. Conversation history lives in memory. Shared records,
reminders, family chat channels and web or device clients are planned.

## Try the packaged CLI

The npm registry release is pending. With Node.js 24 and npm, download the
`homie-npm` artifact from a trusted CI run, extract the ZIP and install the
tested archive from its directory.

```sh
npm install -g ./eeelin-homie-0.1.0-dev.0.tgz
homie --version
homie chat --trace
```

Install a newer archive with the same command and its new filename.
Use `npm uninstall -g @eeelin/homie` to remove the CLI.

## Try it from source

Use Node.js 24 and the pnpm version pinned in `package.json`. From the
repository root, run

```sh
pnpm install --frozen-lockfile
pnpm run chat --trace
```

The default mock works without credentials. Ask `What day is it?` to see
the model request the clock and use its result. Type `/reset` to start over
or `/exit` to quit. See [Terminal chat](docs/chat.md) to configure OpenAI.

## Project guides

- [Development roadmap and release plan](docs/roadmap.md)
- [Target architecture](docs/architecture.md)
- [Code layout and development checks](docs/code-layout.md)
- [Contributing](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)

## License

Homie is licensed under the [Apache License, Version 2.0](LICENSE).
