# Homie

Homie is a household agent in early development. The goal is to let family
members manage shared records and follow up on tasks through chat.

A local Gateway runs in the background and owns a private terminal session.
Connect from multiple terminals, try the read-only clock tool and inspect a
run trace. Closing a terminal keeps the conversation alive. Stopping the
Gateway clears it. You can also [link Weixin ClawBot](docs/weixin.md)
for private text chat with a separate conversation history.

## Try the packaged CLI

Use Node.js 24 and npm. The alpha.4 candidate adds optional Weixin private chat.
For an unpublished build, extract the `release-package` artifact from the
Release rehearsal and run these commands in the extracted directory.
Use `shasum -a 256 -c SHA256SUMS` for the checksum step on macOS.

```sh
sha256sum -c SHA256SUMS
npm install -g ./eeelin-homie-0.1.0-alpha.4.tgz
homie init
homie gateway start
homie gateway status
homie chat --trace
```

Type `/exit`, then run `homie chat` in another terminal to continue. Use
`homie gateway stop` when done. After [publication](docs/releasing.md),
install or update with `npm install -g @eeelin/homie@next`. Stop the service
before upgrading or running `npm uninstall -g @eeelin/homie`.
The [alpha.1 release](https://github.com/eeelin/homie/releases/tag/v0.1.0-alpha.1)
runs `homie chat` directly and has no background service.

## Try it from source

Use Node.js 24 and the pnpm version pinned in `package.json`. From the
repository root, run

```sh
pnpm install --frozen-lockfile
pnpm run build
node dist/src/cli/index.js gateway start
node dist/src/cli/index.js chat --trace
node dist/src/cli/index.js gateway stop
```

The default mock works without credentials. Ask `What day is it?` to see
the model request the clock and use its result. Type `/reset` to start over
or `/exit` to quit. See [Terminal chat](docs/chat.md) to configure OpenAI.

## Project guides

- [Weixin ClawBot setup](docs/weixin.md)
- [Development roadmap and release plan](docs/roadmap.md)
- [Target architecture](docs/architecture.md)
- [Code layout and development checks](docs/code-layout.md)
- [Contributing](CONTRIBUTING.md)
- [Security reporting](SECURITY.md)

## License

Homie is licensed under the [Apache License, Version 2.0](LICENSE).
