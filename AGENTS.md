# Development Constraints

## Language

- Use English for all repository documentation and code, including comments, docstrings, identifiers, commit messages, and pull request titles and descriptions.

## Schema First

- Define shared data protocols, API payloads, configuration, persisted data and tool inputs and outputs with TypeBox under `schema/`, grouped by domain.
- Derive TypeScript types with `Static<typeof Schema>`. Keep behavioral interfaces and implementation-local types in `src/`.
- Validate data at trust boundaries, including model outputs, incoming API requests and deserialized records. Reuse the validated types internally.

## Imports

- Use package import aliases across top-level modules in `src/` and across domains in `schema/`. Keep relative imports within the same module or domain.
- Run `pnpm run check:imports` to verify this rule. Enable the repository pre-commit hook with `git config --local core.hooksPath .githooks`.

## Testing

- Place unit tests next to the implementation in `src/` or `schema/` using `<module>.test.mjs`. Focus each test on one module.
- Place tests of collaborating modules under `test/integration/`. Use deterministic substitutes for external services.
- Reserve `test/e2e/` for complete user workflows through public entry points such as the CLI or HTTP API.
- Run a suite with `pnpm run test:unit`, `pnpm run test:integration` or `pnpm run test:e2e`. Run all suites with `pnpm test`.

## Pull Requests and Review

- Make all code changes on a feature branch and submit a pull request for the repository owner's review before merging into the default branch.
- Do not commit code directly to the default branch or bypass pull request review.
- Merge only after the repository owner has explicitly approved the pull request. Opening a pull request does not authorize merging it.

## Verification Evidence

- Every code pull request must include artifacts from testing and verification of the submitted changes.
- Choose evidence appropriate to the change, such as test reports, command output, screenshots, recordings, or reproducible API request and response examples.
- Attach artifacts to the pull request or provide accessible links in its description. A statement that tests passed is not sufficient evidence.
- Link the GitHub CI test report for the tested revision as verification evidence. Include additional artifacts for behavior outside the automated tests.
- Identify the tested commit and include the verification commands, environment, results, and any limitations needed to interpret the artifacts.
- After changes invalidate prior verification, rerun the affected checks and update the evidence before requesting approval.
- Use synthetic or sanitized data in artifacts; never include credentials or private family data.
