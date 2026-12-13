# Homie development roadmap

The first useful release lets one parent manage a child's points through chat.
The next brings that workflow into the family's existing group chat. See the
[architecture](architecture.md) for boundaries and [PostgreSQL requirements](postgres.md)
for recovery guarantees. The sequence below describes planned work.

## Milestones

1. **Agent runtime.** Give the model a bounded tool loop. Ask for the day of the
   week and verify that the answer uses a clock tool. Inspect a sanitized run trace.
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

## Initial pull requests

Each row is a reviewable change with its own verification evidence.

| Order | Scope | Acceptance check |
| --- | --- | --- |
| 1 | Tool calling protocol | Replay a call and its result through mock and both OpenAI transports. Reject malformed calls. |
| 2 | Tool registry and gateway | Expose allowed tools, validate TypeBox inputs and outputs, and reject unauthorized execution. |
| 3 | Agent loop and context builder | Answer a terminal question using a clock tool and its observation across model steps. |
| 4 | Run traces and limits | Bound steps and time, handle errors and exclude sensitive payloads from traces. |
| 5 | PostgreSQL foundation | Apply migrations to an empty database and run integration tests. |
| 6 | Persistent sessions | Restore history after restart and verify isolation between sessions. |
| 7 | Run queue and coordinator | Serialize household work, reject stale owners and recover interrupted runs. |

The harness controls access, validation and idempotency. Model call IDs correlate
results within a conversation. Durable business operations need independent
identifiers that survive retries. Authoritative values live in Records, separate
from conversational memory.
