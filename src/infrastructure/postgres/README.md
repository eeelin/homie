# PostgreSQL Boundary

This directory is reserved for concrete persistence adapters and migrations. It
contains no database driver or runtime implementation yet.

- Claiming work must atomically enforce at most one active main-agent run per
  household. Finish, failure, and effect commits must reject stale ownership
  tokens. Do not hold a database transaction open across model or network calls.
- Inbox source keys and domain operation IDs need durable uniqueness. A tool
  retry must reuse its operation ID across runs; a model tool call ID alone is
  not an idempotency key.
- Finishing a run must persist its reply or continuation with the event state.
  For business operations that require a receipt, commit the receipt intent
  with the business mutation.
- A timer occurrence must be advanced together with its inbox or outbox entry.
  Job results must be scoped to the task and support safe replay.
