# Phase 00: Production Change Checklist

Use this checklist before production changes once real customer data exists.

## Before Deployment

- Confirm the change is linked to a phase/milestone or issue.
- Confirm unrelated working tree changes are not included.
- Confirm secrets are not present in changed files.
- Confirm `.env.example` files contain placeholders only.
- Confirm staging and production environment variables are separate.
- Confirm database backup is available before migrations.
- Confirm migration has been tested on staging or a production-like copy.
- Confirm rollback or forward-fix plan is written down.

## Required Commands

For code changes:

```powershell
npm run typecheck
npm run lint
```

For database changes:

```powershell
npm run db:migrate -w service
npm run db:status -w service
```

For high-risk tenant/auth changes, also run the relevant integration/e2e tests.

## Tenant Safety Review

Before releasing tenant-related changes, confirm:

- `cafe_id` comes from backend auth/context for authenticated routes.
- Guest routes resolve cafe from `cafeSlug` or an equivalent service-validated public context.
- Repositories filter by `cafe_id` before returning business data.
- Mutations verify the target row belongs to the active cafe.
- Live events and caches include cafe identity.
- Print tokens include cafe identity.

## Post-Deployment Smoke Test

After deployment:

- Open the app.
- Log in as an owner/admin.
- Confirm active cafe context appears correctly.
- Load admin operations.
- Place a test order in staging or a test cafe.
- Confirm live update behavior.
- Confirm receipt/KOT token generation if touched.
- Confirm logs include request IDs.
- Confirm no unexpected error monitoring alerts fired.

## Incident Rollback Notes

If production behavior is unsafe:

- Stop further deployments.
- Disable risky feature gates if available.
- Prefer forward fixes for already-applied database migrations.
- Restore from backup only when data correctness requires it.
- Document customer impact and resolution.

## Secret Rotation Checklist

Rotate a secret when it appears in:

- Git history
- chat logs
- screenshots
- support notes
- application logs
- a shared `.env.example`

Rotation steps:

1. Generate a new value.
2. Update the managed environment variable.
3. Redeploy/restart affected services.
4. Invalidate old tokens/sessions if the secret signs tokens.
5. Record the rotation date and reason in internal notes.
