# CafePOS

CafePOS is a monorepo with a Next.js frontend and a Fastify backend service backed by Postgres.

## Project Layout

- `app`: Next.js application.
- `service`: Fastify backend service, Postgres migrations, seeds, and cafe provisioning.
- `packages/backend-contract`: shared runtime schemas and TypeScript contract types.

## Requirements

- Node.js 22
- npm
- Postgres

## Environment

Create `app/.env` from `app/.env.example`:

```env
NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH=""
BACKEND_SERVICE_URL="http://localhost:4000"
PRINT_TOKEN_SECRET="replace-with-a-long-random-secret"
```

Create `service/.env` from `service/.env.example`:

```env
SERVICE_HOST="0.0.0.0"
SERVICE_PORT="4000"
FRONTEND_ORIGIN="http://localhost:3000"
DATABASE_URL="postgres://cafepos:cafepos@localhost:5432/cafepos"
DATABASE_SSL="false"
```

`PRINT_TOKEN_SECRET` must stay server-only. Use a long random value for real deployments.

## Install

```bash
npm install
```

## Database

Create an empty Postgres database matching `DATABASE_URL`, then run:

```bash
npm run db:migrate -w service
npm run db:seed -w service
```

Provision a local cafe, then create or update an admin user for that cafe:

```powershell
$env:PROVISION_CAFE_NAME="CafePOS Local Cafe"
$env:PROVISION_CAFE_SLUG="cafepos-local-cafe"
$env:PROVISION_CAFE_STATUS="active"
$env:PROVISION_OWNER_EMAIL="owner@cafepos.local"
$env:PROVISION_OWNER_PASSWORD="ChangeMe123!"
npm run db:provision-cafe -w service
```

```powershell
$env:ADMIN_CAFE_SLUG="cafepos-local-cafe"
$env:ADMIN_EMAIL="admin@cafepos.local"
$env:ADMIN_PASSWORD="ChangeMe123!"
$env:ADMIN_ROLE="admin"
$env:ADMIN_DISPLAY_NAME="CafePOS Admin"
npm run db:create-admin -w service
```

Menu/table config lives in:

```text
service/config/tables.json
service/config/menu.json
```

Validate it with:

```bash
npm run config:validate -w service
```

## Run

Start the app and backend together on Linux, macOS, or Windows:

```sh
npm run dev
```

The runner is installed in `node_modules` by `npm install`. Logs are labelled `app` and `service`; Ctrl+C stops both. If either command exits, the runner stops the other.

You can also start each server in its own terminal. Start the backend service:

```bash
npm run dev:service
```

Start the app:

```bash
npm run dev:app
```

By default:

- App: `http://localhost:3000`
- Service: `http://localhost:4000`

## Verification

```bash
npm run typecheck
npm run lint
npm run build
npm run db:status -w service
```

Service health checks:

```text
GET /health
GET /ready
```

## UI Structure

The app UI layer is standardized around:

- `app/src/components/ui/*` for primitives.
- `app/src/components/*` for app-level shared compositions.
- route files for screen assembly.

See [app/UI_COMPOSITION.md](app/UI_COMPOSITION.md) for current UI defaults and legacy patterns that should not be reintroduced.

## Debugging

VS Code debug profiles are included in `.vscode/launch.json`.

- `1. Start Next debug server (:3001)`: starts the app on `http://localhost:3001`.
- `2. Attach to Next worker process`: attaches to the Node worker process that executes App Router server code.

For `app/src/app/api/**/route.ts` breakpoints, trigger the matching HTTP method while the worker process is attached.

### Admin alert sounds

Built-in alert tones stream from hosted Mixkit MP3 URLs; audio files are not stored in this repository. Counter chime is the default, with classic ring, soft bell, and urgent pulse available in the workspace menu. `NEXT_PUBLIC_ADMIN_ALERT_SOUND_PATH` can override the selected tone with your own hosted audio URL.
