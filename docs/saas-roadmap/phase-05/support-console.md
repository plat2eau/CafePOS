# Minimal Support Console

Phase 05G adds backend support-console routes for internal operators. These routes are separate
from normal cafe admin memberships and require the `x-cafepos-support-key` header.

## Enablement

Set `SUPPORT_CONSOLE_KEY` in the service environment. The key must be at least 16 characters.

When `SUPPORT_CONSOLE_KEY` is not set, support routes return `404` so the console is not exposed
by default.

## Routes

- `GET /support/cafes`
  - Optional query: `search`, `status`
  - Lists cafes with subscription status, plan, owner/admin/staff counts, and last order activity.
- `GET /support/cafes/:cafeId`
  - Shows cafe status plus owner/admin/staff users.
- `PATCH /support/cafes/:cafeId/subscription`
  - Payload: `{ "status": "trialing" | "active" | "past_due" | "disabled", "planCode"?: string, "notes"?: string | null }`
  - Updates both `cafes.status` and `cafe_subscriptions.status` so operational gates react
    immediately.

## Permission Boundary

Cafe owners/admins cannot access support routes through bearer auth alone. Support access is an
internal control plane and must remain separate from `cafe_memberships`.
