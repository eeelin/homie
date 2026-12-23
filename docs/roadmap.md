# Homie development roadmap

The first npm alpha shipped a terminal chat. The next milestone is a
long-running Gateway with persistent conversations, CLI access and one
IM channel. The stable v0.1.0 release must resume a conversation after
restart. Family records and shared approvals come later.

## v0.1.0-alpha.1 trial

1. Verify the versioned npm archive in an isolated prefix, compare the CI
   and local builds and follow the [release guide](releasing.md) to publish
   to npm under `next` and attach the archive and checksum to a GitHub prerelease.
2. Install the [packaged CLI](../README.md#try-the-packaged-cli) outside the
   source checkout. Check the version, ask for the weekday, inspect the clock
   trace, reset the session and try an explicit model configuration.
3. Record installation or sign-in problems using sanitized examples. History
   is process-local for the alpha. Keep the stable npm channel unchanged.
   Public npm distribution requires verified scope access and an authorized
   publisher. Use the `next` tag for prereleases.

## Runtime baseline

The terminal runtime is complete through PR #9. It supports a single in-memory
session, mock and OpenAI providers, a read-only clock and opt-in run traces.
The [terminal guide](chat.md) describes what works from source. The
[architecture](architecture.md) describes the longer-term design.

| Order | Scope | Acceptance check |
| --- | --- | --- |
| 1 | Tool calling protocol | Replay a call and its result through mock and both OpenAI transports. Reject malformed calls. |
| 2 | Tool registry and gateway | Expose allowed tools, validate TypeBox inputs and outputs, and reject unauthorized execution. |
| 3 | Agent loop and context builder | Answer a terminal question using a clock tool and its observation across model steps. |
| 4 | Run traces and limits | Bound steps and time, handle errors and exclude sensitive payloads from traces. |

## Open the repository

Follow the [public launch checklist](open-source.md) before and after the visibility change.

1. **Prepare public documentation.** Describe supported features, limitations
   and a credential-free quick start. Verify the instructions from a clean
   checkout. Add contribution guidelines and a private vulnerability reporting
   route. Keep the existing owner review and verification requirements.
2. **Review what will become public.** Verify the [Apache-2.0 license](../LICENSE)
   and package metadata. Review all branches and history, pull requests,
   issues, CI logs and artifacts for credentials, household data and personal
   details. Remediate findings before changing visibility.
3. **Verify public contributions.** Review the CI permissions for untrusted
   changes. After the owner makes the repository public, repeat the quick start
   from an anonymous clone and exercise a fork PR without secrets or write access.
   Keep test checks and owner review in place for changes to main.

## v0.1.0 npm release

The following is the intended stable release experience.
```sh
npm install -g @eeelin/homie@latest
homie --version
homie init
homie gateway start
homie chat
```

Run the same install command to update. Verify the installed version and
resume chat from a different working directory. To return to a prior release,
install its exact version after checking local data compatibility.

### Implementation order

| Order | Reviewable change | Acceptance check |
| --- | --- | --- |
| 1 | CLI alpha and trusted publishing | Install from npm and verify the workflow identity. Confirm direct publish on the next release. |
| 2 | Local Gateway and profile | Start once, disconnect, reconnect from another directory and stop independently. |
| 3 | Weixin private channel | Bind the scanning account, verify private text and clock replies and isolate CLI history. Store progress and replay IDs across restarts. |
| 4 | Session management and SQLite | Restore completed turns on Gateway restart and make reset durable. Test concurrent writes and crash recovery. |
| 5 | Channel routing | Generalize private session routing to verified members and audiences. |
| 6 | Identity and access | Require verified account binding and enforce scope before enabling IM access. Reject unknown senders and test isolation. |
| 7 | Service installation and release | Test automatic startup, upgrade, backup, rollback and a clean install with a real model. |

### Conversation recovery

Propose a local SQLite adapter behind a session store interface for this
single-user release. Keep state in an owner-only data directory outside the
global package and source tree. Document the path, backup process and deletion
procedure. Keep SQLite inside the Gateway. The first installation should require only
the npm package and Node.js.

- Atomically save the user message and final reply before acknowledging success.
  Restore them in order. Exclude incomplete turns, tool observations, provider
  replay state, credentials and traces.
- Start with one active conversation per private channel identity in each profile. Prevent concurrent
  writers from silently overwriting it. Keep separate profiles isolated.
- Make local storage and model transmission clear. Switching to a different
  provider or endpoint must not silently send earlier private conversations.
- Version the store and test migration. Preserve data on upgrade. Refuse an
  incompatible store with recovery guidance instead of silently resetting it.

### Release acceptance

1. Install the archive, start chat, give the model a synthetic fact and exit.
2. Restart the Gateway and connect from another directory. Ask a follow-up. Assert that
   the prior exchange reaches a deterministic test provider in order, then
   repeat the trial with a real model. Verify the clock and opt-in trace.
3. Upgrade via npm and confirm that settings and conversation history survive.
   Run `/reset`, exit and restart. Verify that the earlier fact is absent.
4. Exercise a failed request and a forced shutdown. Verify that the last
   completed exchange remains intact and no partial turn appears.

## After the npm trial

1. **Deployment feedback.** Reproduce installation, upgrade and session
   recovery issues on a clean host and ship fixes through the release workflow.
2. **Household persistence and scheduling.** Introduce PostgreSQL migrations
   for the shared service and a path to import local history with consent.
   Implement durable events, checkpoints, session isolation and one active
   main run per household. Test recovery and stale worker rejection against
   the [PostgreSQL requirements](postgres.md).
3. **Structured records (single-user trial).** Let the agent propose versioned
   JSON Schema definitions over fixed tables with JSONB data. Support discovery,
   append, query, aggregation and corrections through scoped operations. Award
   five points, correct to three, replay the request and verify a balance of
   three through the read API. Preserve the original entry. Use the same Records
   domain for grades and vision exams. Keep arbitrary SQL out of model tools.
4. **Household access.** Bind verified identities to members and audiences.
   Enforce permissions during context assembly, tool execution and delivery.
   A child can request points, a parent can approve, and revocation while
   waiting blocks execution. Audit changes and keep private data out of groups.
5. **First family channel (household trial).** Extend the private IM channel to household groups.
   Resolve senders, group and direct messages, quoted replies and delivery
   retries. A repeated delivery of a parent's points message credits once.
   Ask for clarification when the subject is ambiguous.
6. **Tasks and reminders.** Track task state, schedule recurring checkups,
   resume on feedback and respect quiet hours. Adjust frequency to the family.
   Canceling a task suppresses pending reminders.
7. **Further capabilities.** Prioritize scoped long-term memory, context
   compaction, delegated work, a review dashboard, physical displays, additional
   providers and multimodal input based on trial feedback.

The harness controls access, validation and idempotency. Model call IDs correlate
results within a conversation. Durable business operations need independent
identifiers that survive retries. Authoritative values live in Records, separate
from conversational memory.
