# Phase 06 Backup and Restore Runbook

## Scope

This runbook covers the hosted Postgres database used by CafePOS production, staging, and
pilot environments. It is required before expanding beyond friendly pilots.

## Backup Schedule

- Production: automated daily logical backup, once every 24 hours.
- Production pre-deploy: manual backup before any schema migration.
- Staging: automated daily logical backup is optional, but staging must be restore-ready.
- Local development: no scheduled backup requirement.

## Retention

- Daily production backups: retain for 30 days.
- Pre-deploy production backups: retain for 90 days.
- Staging restore drill backups: retain until the drill is reviewed.

## Backup Contents

Backups must include:

- full schema
- data
- roles or role recreation notes
- extension list
- migration history in `public.service_migrations`

Backups must not be stored in the application repository.

## Restore Procedure

1. Create an empty target database.
2. Restore the selected backup into the target database.
3. Confirm extensions are available, especially `pgcrypto`.
4. Run `npm run db:status -w service` against the restored database.
5. Run `npm run typecheck`.
6. Run `npm run lint`.
7. Run targeted tenant isolation tests against the restored staging database.
8. Smoke test login, cafe selection, ordering, dashboard, exports, and support console.
9. Record the backup timestamp, restore target, commands used, test results, and operator.

## Staging Restore Drill

Perform a staging restore drill before expanding production pilots.

Drill record template:

- Drill date:
- Operator:
- Source backup timestamp:
- Target database:
- Restore start:
- Restore end:
- `db:status` result:
- Typecheck/lint result:
- Tenant isolation test result:
- Smoke test result:
- Issues found:
- Follow-up owner:

## Migration Rollback/Forward Policy

- Existing migration files in `service/migrations/` are immutable once shared or applied.
- Failed production migrations should be fixed with a new forward migration.
- Rollback means restoring the pre-deploy backup only when the application cannot safely operate
  with a forward fix.
- Before restoring production, document the data-loss window and customer impact.

## Production Migration Checklist

- Migration reviewed.
- Backup confirmed.
- Staging migration passed.
- Typecheck, lint, and build passed.
- Tenant isolation tests passed.
- Rollback or forward-fix decision documented.
- Post-deploy smoke test owner assigned.
- Post-deploy smoke test completed.

## Restore Drill Acceptance

A restore drill is accepted only when:

- the restored database reaches the expected migration state
- tenant isolation tests pass
- support-console access works without exposing session tokens or password hashes
- exports from one cafe do not include another cafe's rows
- any data or schema discrepancy has an owner
