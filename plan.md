# CafePOS Follow-Up Decisions

The backend migration is complete. These are the remaining architecture decisions to revisit as the product moves toward cafe deployments.

## 1. Do We Need Stronger Duplicate-Action Protection?

Current state:
- The frontend disables buttons while requests are in flight.
- The backend uses service-owned transactions and state checks for sensitive workflows.
- There are no explicit idempotency keys yet.

Question:
- Is frontend deduplication plus backend state validation enough, or should we add stronger backend protection for duplicate actions?

Current recommendation:
- Keep frontend deduplication.
- Keep backend state checks as the source of truth.
- Add row-level transaction locks, such as `SELECT ... FOR UPDATE`, around high-impact actions when we harden those workflows.
- Do not add full idempotency keys yet unless we introduce offline mode, automatic retry queues, mobile sync, or payment gateway callbacks.

Actions most worth hardening:
- tab payments
- close out-check
- transfer out-check to tab
- transfer table session to tab
- clear table session

## 2. Where Should Receipt/KOT Token Logic Live?

Current state:
- Print token generation and validation live in the Next app.
- Tokens are signed with `PRINT_TOKEN_SECRET`.
- This no longer depends on any old provider secrets.

Question:
- Should print token generation and validation remain in the Next app, or move into the Fastify backend service?

Current recommendation:
- Keep it in the Next app for now because it works and is isolated.
- Consider moving it into the backend service later because the service owns order, receipt, and KOT data.

Reasons to move it later:
- centralizes print authorization with backend data access
- makes print tokens service-owned like admin sessions
- reduces app-side business/security logic

## 3. Should We Keep the Custom Migration Runner?

Current state:
- Migrations are managed by `service/src/db/cli.ts`.
- Scripts exist for migrate, status, seed, reset, table listing, admin creation, config validation, and config sync.

Question:
- Should we keep the custom SQL migration runner long-term, or switch to a standard migration tool before wider deployment?

Current recommendation:
- Keep the custom runner for now.
- Revisit before larger production rollout if migrations become more complex or need richer operational tooling.

Possible tools if we switch:
- node-pg-migrate
- Drizzle Kit
- Kysely migrations
- Prisma migrations

Reasons to switch later:
- stronger migration history tooling
- better rollback/down migration conventions
- broader community familiarity
- fewer custom maintenance responsibilities
