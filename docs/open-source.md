# Public launch checklist

Complete these checks on the revision intended for public access. Record
sanitized results in the review PR. Keep raw scan data outside the repository.

## Before changing visibility

- Verify the Apache-2.0 license, package metadata and rights to distribute
  included files. Check the dependency licenses and any required notices.
- Fetch all branches and tags. Run `gitleaks git . --log-opts=--all --redact`
  and scan an export of the proposed public tree. Review author metadata,
  commit messages, old configurations and any matches for personal data.
- Review issues, PR bodies, comments, CI logs and artifacts, including previous
  revisions where available. Check home paths, private endpoints, OAuth URLs,
  credentials and household data. Revoke exposed credentials before cleanup.
  An automated scan cannot establish that a history is safe to publish.
- Review repository access, branch rules, Actions secrets and workflow
  permissions. Untrusted PRs should run read-only checks without secrets.
  The report publisher must skip forks and never execute downloaded code.
- Verify [contribution instructions](../CONTRIBUTING.md) and arrange a
  private [security reporting channel](../SECURITY.md). Confirm the npm
  scope and package name independently before releasing.
- Have the owner review the findings and decide when to change visibility.

## After opening the repository

- Verify anonymous cloning and the README quick start in a clean directory.
- Enable and verify private vulnerability reporting. Verify that the main
  branch requires owner review and passing checks. Exercise a fork PR and
  confirm it cannot publish a write-enabled report.
- Verify the packaged CLI using the [package smoke test](code-layout.md#npm-package).
  Track remaining release work in the [roadmap](roadmap.md).
