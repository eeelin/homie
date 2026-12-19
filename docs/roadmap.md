# Homie development roadmap

The next milestones are to open the repository, publish a versioned release
and run it on one household host. The initial deployment is a personal trial.
Managing a child's points and inviting other household members come later.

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

1. **Prepare public documentation.** Describe supported features, limitations
   and a credential-free quick start. Verify the instructions from a clean
   checkout. Add contribution guidelines and a private vulnerability reporting
   route. Keep the existing owner review and verification requirements.
2. **Review what will become public.** Confirm the license with the owner and
   include it in the repository. Review all branches and history, pull requests,
   issues, CI logs and artifacts for credentials, household data and personal
   details. Remediate findings before changing visibility.
3. **Verify public contributions.** Review the CI permissions for untrusted
   changes. After the owner makes the repository public, repeat the quick start
   from an anonymous clone and exercise a fork PR without secrets or write access.
   Keep test checks and owner review in place for changes to main.

## Proposed v0.1.0 personal deployment

The release should let one operator install a known version, chat with a
configured model, inspect a clock call and restart the runtime without
rebuilding the repository. Use synthetic prompts during the trial.

| Order | Reviewable change | Acceptance check |
| --- | --- | --- |
| 1 | Standalone service and CLI client | Start the service independently, check readiness and connect from the CLI. Exiting the CLI leaves the service running. Keep the existing local CLI flow. |
| 2 | Deployment package | Start on a clean host with Docker Compose. Keep configuration and credentials outside the image. Require authentication, limit access to the host and handle shutdown cleanly. |
| 3 | Release workflow | Build a candidate from a reviewed commit. Run tests and a clean installation smoke test against the image. Publish a GitHub Release with the version, image digest, setup steps, limitations and rollback instructions. |
| 4 | Household trial | Install the published image by digest, verify a real model reply and a clock trace, restart, reconnect and rehearse rollback to a known working image. Record sanitized results. |

Use the mock provider for repeatable smoke tests. Verify API key configuration
on the deployment host. The current browser OAuth callback uses loopback on
the same machine. Document which sign-in paths have been tested for headless
use. Keep chat history in memory for this release and make restart behavior
explicit. A restart clears the conversation and preserves external settings.

## After the deployment trial

Use deployment feedback to prioritize the remaining work. Start persistence
with migrations on an empty database, then test session recovery and worker
ownership. See the [PostgreSQL requirements](postgres.md).

1. **Deployment feedback.** Reproduce setup, restart and recovery issues on a
   clean host and ship fixes through the same release workflow.
2. **Persistence and sessions.** Use PostgreSQL for messages, events, runs and
   checkpoints. Route terminal chat through the same worker as other channels.
   Resume after restart, isolate histories and allow one active main run per
   household. Waiting for input or a delegated job must release the worker.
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
5. **First family channel (household trial).** Connect one chat platform.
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
