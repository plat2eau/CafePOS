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

Check migration status:

```powershell
npm run db:status -w service
```

List tables in the connected database:

```powershell
npm run db:tables -w service
```

Reset is destructive and requires an explicit confirmation variable:

```powershell
$env:CONFIRM_DB_RESET="cafepos"
npm run db:reset -w service
```
