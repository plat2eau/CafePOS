# CafePOS Backend Service

Fastify service for CafePOS backend workflows.

## Development

```powershell
npm install
npm run dev:service
```

The service listens on `SERVICE_HOST` and `PORT`, defaulting to `0.0.0.0:4000`.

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
- `PORT`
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

Validate menu/table JSON config used for new cafe provisioning:

```powershell
npm run config:validate -w service
```

Config lives in `service/config/tables.json` and `service/config/menu.json`.
It is consumed by development seeds and cafe provisioning; there is no manual production sync command.

Check migration status:

```powershell
npm run db:status -w service
```

List tables in the connected database:

```powershell
npm run db:tables -w service
```

Provision a local cafe, then create or update an admin user for that cafe:

```powershell
$env:PROVISION_CAFE_NAME="CafePOS Local Cafe"
$env:PROVISION_CAFE_SLUG="cafepos-local-cafe"
$env:PROVISION_CAFE_STATUS="active"
$env:PROVISION_CAFE_ID="00000000-0000-4000-8000-000000000000" # optional deterministic id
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

Reset is destructive and requires an explicit confirmation variable:

```powershell
$env:CONFIRM_DB_RESET="cafepos"
npm run db:reset -w service
```
