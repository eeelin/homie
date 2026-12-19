# Releasing Homie

The [Release workflow](../.github/workflows/release.yml) rehearses releases on
PRs that change the workflow, packaging scripts or manifest. Running it manually
also stops after verification. Download and extract the `release-package`
artifact within 14 days to [try the CLI](../README.md#try-the-packaged-cli).

## First public alpha

1. Review and merge the release PR. Review the [public launch checklist](open-source.md)
   and inspect the archive. Publishing exposes its contents on npm even if the
   GitHub repository is private. Changing repository visibility is a separate
   owner decision.
2. Verify that your npm user or organization controls the `@eeelin` scope
   and can [publish public packages](https://docs.npmjs.com/creating-and-publishing-scoped-public-packages/).
   If the scope differs, update the package identity and release checks in a PR first.
3. Restrict creation, updates and deletion of `v*` tags to release maintainers
   in GitHub rulesets. Review workflows with access to repository secrets.
4. Create a short-lived granular npm access token with package read and write
   access limited to the `@eeelin` scope and permission to bypass 2FA for CI.
   Store it as `NPM_BOOTSTRAP_TOKEN` in [Actions secrets](https://github.com/eeelin/homie/settings/secrets/actions)
   immediately before the first release. Keep it out of logs, issues and chat.
5. Fetch main and confirm the displayed commit is the reviewed release revision.
   Confirm its manifest version is `0.1.0-alpha.1`.

```sh
git fetch origin main
git log -1 --oneline origin/main
git show origin/main:package.json | head
```

Push the matching tag when ready to publish publicly.

```sh
git tag v0.1.0-alpha.1 origin/main
git push origin refs/tags/v0.1.0-alpha.1
```

Watch [Release](https://github.com/eeelin/homie/actions/workflows/release.yml).
Revoke the bootstrap token on npm and delete the Actions secret immediately
after publication. Verify `npm view @eeelin/homie dist-tags --registry=https://registry.npmjs.org`
and test the [installation](../README.md#try-the-packaged-cli) on a clean host.

## Subsequent releases

Before the next tag, configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
on the package. Select GitHub Actions, owner `eeelin`, repository `homie`,
workflow filename `release.yml`, no environment and permission for `npm publish`.
Leave the bootstrap secret unset. The publish job uses GitHub OIDC on a
GitHub-hosted runner. Configure trust close to the next release to avoid expiry.

Update the version by reviewed PR. A tag must match the package version exactly
and point to a commit in the history of main. Numbered alpha, beta and rc
versions use `next` and a GitHub prerelease. Stable versions use `latest`.

The tag run repeats checks, installation, upgrade and an npm dry run. The publish
job verifies the checksum and publishes that archive. GitHub Release creation
runs last. If a job fails, inspect its log and rerun failed jobs. A retry skips
an existing npm version only when its SHA-512 integrity matches the archive.
For different contents, use a new reviewed version and tag. Never move a release tag.
