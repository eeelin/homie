# Contributing to Homie

Start with the [roadmap](docs/roadmap.md) and [code layout](docs/code-layout.md).
For a change to the agent protocol or an application boundary, describe the
use case and expected behavior in an issue before investing in a large patch.
Use the [security reporting process](SECURITY.md) for vulnerabilities.

## Local development

Use Node.js 24 and the pnpm version pinned in `package.json`. Run these commands
from the repository root on a feature branch.

```sh
pnpm install --frozen-lockfile
git config --local core.hooksPath .githooks
pnpm run chat --trace
```

The mock provider needs no account. Keep local settings in `agent.local.json`
and pass the path explicitly with `--config`. Use synthetic household data.

## Review

Follow [AGENTS.md](AGENTS.md) for English code and documentation, TypeBox
schemas, import boundaries and test placement. Before opening a pull request,
run the following checks.

```sh
pnpm run typecheck
pnpm run check:imports
pnpm test
pnpm run test:package
```

Describe the user-visible change and its limitations. Include the tested
commit, environment, commands and a link to the CI report or job logs. Add
sanitized evidence for behavior outside the test suite. Fork builds run the
checks without publishing a write-enabled report. Use the individual test
jobs and JUnit artifacts in that case. The repository owner reviews changes
before merge.
