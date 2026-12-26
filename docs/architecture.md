# Homie Core Architecture

Status: Proposed for review.

Homie is a household agent. Members use existing chat channels for everyday requests; a web interface and devices can read authorized views of the same data. The first deployment serves one household. The design keeps household identity explicit so the agent's execution policy can later apply independently to each household.

## Bounded contexts

Organize the modular monolith by the decisions each business context owns.
Context boundaries apply within one deployment and database. Each context
owns its writes and exposes operations or queries to other modules.

| Context | Aggregate or consistency boundary | Rule owned here |
| --- | --- | --- |
| Access | Approval request and delegation | Bind approval to a specific action, approver, expiry, and resource version. |
| Records | Record definition, individual record, and numeric ledger stream | Validate records against their definition version. Apply ledger operations once and preserve corrections as new entries. |
| Tasks | Task | Only the task decides whether evidence satisfies its completion criterion. |

Access supplies actor and audience scope to each context. The agent is an
application-level consumer of these operations. Its tool gateway checks access
before routing a command. Web and device adapters use the same authorized
business ports. Domain modules have no dependency on the agent loop or chat
provider.

For a points award, the chat adapter identifies the member, the agent selects
the award operation, and Records appends to the configured ledger under its operation
ID. A display later reads the ledger balance from Records. For an exam follow-up,
Records owns the exam result. A task application handler resolves an
authorized reference to that result and passes the verified evidence to Tasks.
Tasks owns completion and the scheduler observes that state before sending a
reminder. A single member can participate in both workflows without becoming
the root of a transaction spanning the whole household.

## Runtime and deployment

The Gateway is the long-running application process for a household.
It owns provider startup, the local REST API, sessions and the agent loop.
The CLI launches or stops the process and connects as an API client.
The tool gateway inside the agent is a separate policy boundary for tool calls.

Each profile has a private terminal session and an optional private Weixin
session. The [Weixin adapter](weixin.md) runs in the Gateway process. It
checks the sender against the account that confirmed the binding. The
Gateway maps this principal to a separate private scope with only the
read-only clock tool. A shared queue serializes model runs. The terminal
returns HTTP 409 while busy and the poller waits for a turn. Each channel
has separate history and reset behavior. Both histories live in memory.

For additional channels, verify
the sender, bind the external account to a member and resolve the audience
before routing a message. Keep transport identity, member identity and
session identity separate. Never attach an IM chat to the local owner session
by default. A group and a private chat must have isolated histories.

The [first stable npm release](roadmap.md#v010-npm-release) targets one local user.
It proposes SQLite for conversation history behind a session store interface.
The following PostgreSQL and worker design targets the later shared service.

Build a TypeScript modular monolith on Node.js with PostgreSQL. Use model APIs through a thin provider adapter. Homie owns context assembly, the model and tool loop, permissions, delegation, and task semantics. A coding agent or managed agent runtime is not a dependency.

Start with one application instance and one agent worker. Keep channel adapters, scheduler, worker, and dispatcher as separate responsibilities in the same codebase. PostgreSQL holds durable events, domain state, and delivery intents. A separate broker and workflow engine are unnecessary for the initial deployment.

The event lifecycle adapts the inbox, timer, memory, permissions, and outbox model in [Building always-on agents](https://claude.com/resources/articles/building-always-on-agents). Homie adds household-scoped execution, authorization tied to members and audiences, structured records, and durable tasks.

```mermaid
flowchart LR
    Chat[Chat adapters] --> Inbox[Event inbox]
    Scheduler --> Inbox
    Inbox --> Coordinator[Run coordinator]
    Coordinator --> Context[Authorized context builder]
    Context --> Agent[Main agent loop]
    Agent --> Gateway[Tool gateway]
    Gateway --> Domain[Records, tasks, memory, approvals]
    Domain --> Scheduler
    Domain --> Outbox
    Outbox --> Dispatcher --> Chat
    Gateway --> Jobs[Background jobs or subagents]
    Jobs --> Inbox
    Clients[Web and devices] --> API[Authorized API] --> Domain
```

## Sessions, runs, and scheduling

A session holds conversation history and references to ongoing work. A run is one bounded execution of the main agent in a session. V1 permits at most one active main-agent run per household across all sessions; incoming messages can still be received and persisted while it runs. Fixed reminders and authorized Web and device reads can proceed independently.

Process events in session order where they depend on each other. Prefer interactive work across sessions while giving due or aging work a chance to run. Bound each run by elapsed time, tool timeouts, and model steps. Continuations yield at safe boundaries; v1 does not preempt a model call mid-flight.

For long work, persist the task, completed steps, and pending operation before releasing the slot. Waiting for a member, a retry, or a background result does not consume a slot. The next event starts a fresh run that reloads authorized context and current domain state. An interrupted worker leaves recoverable work; before adding multiple workers, enforce household ownership of a run and reject commits from workers that lost ownership.

## Identity, context, and authorization

Channel adapters bind verified source accounts to household members. A run carries its household, actor or delegation, session, and intended audience. A shared voice device without a verified speaker cannot claim a member's authority. A scheduled event carries the task's delegation and does not acquire privileges from the scheduler.

The context builder selects system rules, available tools, relevant conversation history, scoped memory, and task references before each model invocation as needed. It filters by the actor's access and the run's audience: a parent who can read a private report cannot use that access to answer a family group with its contents. Keep derived summaries scoped to their inputs; after revocation, exclude inaccessible material when rebuilding context, including from stored summaries and tool results.

The model proposes actions; the harness enforces them. The tool gateway checks current permissions, validates inputs, and invokes domain services. Web, devices, and background operations use the same domain policies. Devices receive narrowly scoped read access. The model has no direct database, shell, or policy store access. A system administrator role does not grant application-level access to private records.

For an approval, persist the proposed action, eligible approver, expiration, and relevant data version. Suspend the run. When an approval arrives, verify the approver and recheck permissions and preconditions before acting. The dispatcher checks the intended audience and applicable revocations again before delivery.

## Durable state

| State | Responsibility |
| --- | --- |
| Records | Structured facts and provenance, such as a points ledger or the date and result of an exam. |
| Tasks | Owner, status, completion criteria, progress, and links to relevant records. |
| Timers | Scheduled occurrences that enqueue work or prepare fixed reminders. |
| Memory | Instructions, preferences, and context with attribution, visibility, and scope. |
| Inbox and outbox | Durable incoming events and outgoing delivery intents, with processing state. |

Keep permission, audit, and system schemas under application control. The agent may propose versioned business record definitions through validated tools, for example a new exam tracker. The application validates definitions and data, constrains who can change them, and protects the stable API views consumed by clients. A numeric ledger stream is scoped by household, record definition, and subject. Its balance derives from its entries. Points are one use of a numeric ledger. Corrections add an auditable adjustment. Do not duplicate authoritative facts in free-text memory.

Write memory through the harness as scoped entries. Separate explicit instructions from inferred preferences. Sequential runs prevent overlapping main-agent memory writes, but conflicting member instructions still require an applicable household rule or clarification. Use transactional domain operations and version checks where a stale update could overwrite a newer change from the Web or a resumed task.

## Tasks, reminders, and delegation

Tasks can be pending, active, waiting for a member or result, completed, or canceled. A member's confirmation may complete an ordinary task; a task that requires a record completes only after the required data is present. A reminder sent is not evidence of completion. An exam follow-up date can come from the family or an authorized record; ask the responsible member when it is missing.

Choose an initial reminder interval by task type. Allow a one-time snooze, a change to the recurring interval, and stop. Respect quiet hours and frequency limits. Recheck task state before delivery so completed or canceled tasks suppress pending reminders. Creating a follow-up does not authorize notifying additional members.

Use deterministic jobs for work such as parsing a file, calculating points, or sending an approved notification. Use a subagent when a task needs independent model judgment, such as interpreting changes in a monthly asset report. It can run in parallel with the main agent, defaults to read-only, and receives bounded inputs and task-specific tools. It cannot directly write shared memory or contact members. Return a result event tied to the task; the receiving run checks current authorization and task state before applying or disclosing the result.

A recurring subagent assignment is a durable task with a schedule. Each occurrence starts fresh with its authorized inputs and relevant task history. Add the first subagent when a concrete workload needs it; the initial job and result contract supports both deterministic work and later delegation.

## Recovery and verification

- Deduplicate source events and assign stable idempotency keys to mutations. Persist business changes and their delivery intents in the same transaction where both are required. Keep database transactions short and outside model and network calls.
- Recover abandoned work after restart. Persist retry state and cap retries. Treat outgoing delivery as potentially repeated across a crash unless the channel offers idempotent delivery; do not claim exactly-once delivery.
- Trace event, run, task, tool action, and delivery IDs. Keep sensitive content out of routine logs. Measure queue wait separately from run time, along with reminder lateness and job failures.
- Verify that duplicate chat events and restarts do not double-credit points; a short interactive run proceeds while a background job is pending; canceled tasks suppress unsent reminders; and permission revocation while waiting prevents stale results from being applied or disclosed. Verify that private context does not enter a group run.

The initial product slice is chat-based points recording and correction, an authorized balance read, and one task with a scheduled follow-up. Revisit concurrency if measured queue wait repeatedly harms interaction after runs have been bounded. Consider independent read-only runs before allowing concurrent writes to shared memory.

The initial chat provider, model provider, and exact schedule defaults remain open.
