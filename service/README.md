# CafePOS Backend Service

Fastify service for CafePOS backend workflows.

## Development

```powershell
npm install
npm run dev:service
```

The service listens on `SERVICE_HOST` and `SERVICE_PORT`, defaulting to `0.0.0.0:4000`.

## Health Checks

```text
GET /health
GET /ready
```

`/health` returns process status. `/ready` verifies that Postgres is reachable.

## Environment

Create `service/.env` from `service/.env.example`. The service loads this file automatically in development and production startup scripts.

Required:
- `DATABASE_URL`

Optional:
- `DATABASE_SSL`
- `SERVICE_HOST`
- `SERVICE_PORT`
- `FRONTEND_ORIGIN`

## Database

Create an empty Postgres database named in `DATABASE_URL` before running migrations. For example:

```powershell
createdb cafepos
```

Apply service-owned Postgres migrations:

```powershell
npm run db:migrate -w service
```

Seed development data:

```powershell
npm run db:seed -w service
```

Validate menu/table JSON config:

```powershell
npm run config:validate -w service
```

Sync menu/table JSON config into Postgres:

```powershell
npm run config:sync -w service
```

Config lives in `service/config/tables.json` and `service/config/menu.json`. Sync is explicit and idempotent; missing tables are deactivated, missing menu items are marked unavailable, and categories are upserted but not deleted so historical orders remain valid.

Check migration status:

```powershell
npm run db:status -w service
```

List tables in the connected database:

```powershell
npm run db:tables -w service
```

Create or update a local admin user:

```powershell
$env:ADMIN_EMAIL="admin@cafepos.local"
$env:ADMIN_PASSWORD="ChangeMe123!"
$env:ADMIN_ROLE="admin"
$env:ADMIN_DISPLAY_NAME="CafePOS Admin"
npm run db:create-admin -w service
```

Reset is destructive and requires an explicit confirmation variable:

```powershell
$env:CONFIRM_DB_RESET="cafepos"
npm run db:reset -w service
```
