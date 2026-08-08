# Phase 00: Environment and Secret Inventory

This document is the Phase 00 operating baseline for CafePOS environments and secrets.

## Environments

CafePOS should use three named environments before real pilots:

| Environment | Purpose | Data Policy | Deployment Policy |
| --- | --- | --- | --- |
| `development` | Local development and automated tests. | Local or disposable data only. | May use local secrets and local Postgres. |
| `staging` | Production-like validation before release. | Demo/synthetic data only unless explicitly approved. | Must run migrations and smoke tests before production. |
| `production` | Real customer cafes. | Customer data. | Requires backup confirmation, migration checklist, and rollback plan. |

## Current Environment Variables

### Next.js App

Source: `app/.env.example`

| Variable | Owner | Environments | Secret | Current Example | Notes |
| --- | --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH` | App | development, staging, production | No | empty string | Public client value. May point to a hosted alert sound path. |
| `BACKEND_SERVICE_URL` | App server | development, staging, production | No | `http://localhost:4000` | Server-side URL used by the Next app to call the Fastify service. |
| `ERROR_MONITORING_WEBHOOK_URL` | App server | development, staging, production | Maybe | empty string | Optional fallback webhook for frontend runtime/API monitoring events. |
| `NEW_RELIC_ENABLED` | App server | development, staging, production | No | `false` | Explicit gate for New Relic APM/browser publishing. Set to `true` only where telemetry should be sent. |
| `NEW_RELIC_APP_NAME` | App server | staging, production | No | `CafePOS App` | New Relic APM/browser app name. |
| `NEW_RELIC_LICENSE_KEY` | App server | staging, production | Yes | empty string | Enables New Relic Node/browser monitoring when set. |
| `NEW_RELIC_LOG_LEVEL` | App server | staging, production | No | `info` | Optional New Relic agent log level. |
| `PRINT_TOKEN_SECRET` | App server | development, staging, production | Yes | placeholder only | Must be long, random, server-only, and unique per environment. |

### Backend Service

Source: `service/.env.example`

| Variable | Owner | Environments | Secret | Current Example | Notes |
| --- | --- | --- | --- | --- | --- |
| `SERVICE_HOST` | Service | development, staging, production | No | `0.0.0.0` | Bind host for Fastify. |
| `PORT` | Service | development, staging, production | No | `4000` | Service port. |
| `FRONTEND_ORIGIN` | Service | development, staging, production | No | `http://localhost:3000` | CORS origin. Use exact production/staging app origins. |
| `DATABASE_URL` | Service | development, staging, production | Yes | local Postgres URL | Must be managed as a secret outside local development. |
| `DATABASE_SSL` | Service | development, staging, production | No | `false` | Production should normally use SSL if the database provider requires it. |
| `ERROR_MONITORING_WEBHOOK_URL` | Service | development, staging, production | Maybe | empty string | Optional fallback webhook for backend error monitoring events. |
| `NEW_RELIC_ENABLED` | Service | development, staging, production | No | `false` | Explicit gate for New Relic APM publishing. Set to `true` only where telemetry should be sent. |
| `NEW_RELIC_APP_NAME` | Service | staging, production | No | `CafePOS Service` | New Relic APM service name. |
| `NEW_RELIC_LICENSE_KEY` | Service | staging, production | Yes | empty string | Enables New Relic Node monitoring when set. |
| `NEW_RELIC_LOG_LEVEL` | Service | staging, production | No | `info` | Optional New Relic agent log level. |

## Planned Environment Variables

These are not required immediately, but Phase 05 and later should reserve names deliberately.

| Variable | Phase | Secret | Notes |
| --- | --- | --- | --- |
| `SUPPORT_CONSOLE_ADMIN_EMAILS` | 05 | Maybe | Only if support access starts as configured allowlist. Prefer database-backed support users later. |
| `ERROR_TRACKING_DSN` | 06 | Maybe | Depends on provider. Treat as non-public unless provider says client DSN is safe. |
| `RAZORPAY_KEY_ID` | 08 | No | Public-ish identifier, but still keep server-managed where possible. |
| `RAZORPAY_KEY_SECRET` | 08 | Yes | Server-only. |
| `RAZORPAY_WEBHOOK_SECRET` | 08 | Yes | Server-only and environment-specific. |
| `STRIPE_SECRET_KEY` | 08 | Yes | Future, only if Stripe is added. |
| `STRIPE_WEBHOOK_SECRET` | 08 | Yes | Future, only if Stripe is added. |

## Secret Hygiene Rules

- `.env.example` files must contain placeholders only.
- `PRINT_TOKEN_SECRET`, `DATABASE_URL`, payment secrets, webhook secrets, and service credentials
  must never be committed with real values.
- Each environment must have different secret values.
- Any credential that appears in Git, chat, screenshots, logs, or support notes must be rotated.
- Production secrets should live in the deployment platform's managed environment store.
- Local `.env` files must remain untracked.

## Immediate Rotation Action

`app/.env.example` previously contained a real-looking `PRINT_TOKEN_SECRET` value. It has been
replaced with a placeholder.

Required follow-up:

- Rotate `PRINT_TOKEN_SECRET` in every environment if the old example value was copied anywhere.
- Invalidate any outstanding print tokens generated with that value if they exist.
- Keep future example values obviously fake.

## Verification Checklist

- `app/.env.example` contains no real secrets.
- `service/.env.example` contains no real production database URL.
- Production and staging secrets are not copied from development.
- `FRONTEND_ORIGIN` points to exactly one expected app origin per environment.
- `BACKEND_SERVICE_URL` points to the matching backend for each environment.
- `PRINT_TOKEN_SECRET` is at least 32 random bytes or equivalent entropy.
