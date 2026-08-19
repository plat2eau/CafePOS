# OrderDesk Fastify -> FastAPI Migration Risk Register
Day 1 working document | 18 August 2026
Purpose: use this document while porting each API. It records risks and hidden coupling found while tracing the current Fastify backend. Not every item applies to every endpoint.
> Migration rule of thumb Preserve behavior first. Do not copy accidental complexity blindly, but do not change a business invariant during the port without understanding and testing it.


## 1. Risk summary
| ID | Risk | Severity | Applies to | Status |
| --- | --- | --- | --- | --- |
| R1 | Tenant isolation must survive the port | High | All tenant-scoped APIs | Open |
| R2 | Admin cafe header is client input; membership validation is the trust boundary | High | Authenticated admin APIs | Open |
| R3 | Auth cache may temporarily contain stale memberships | Medium | Authenticated APIs | Verify |
| R4 | Resource-limit check and INSERT are not atomic | High | Plan-limited writes | Open |
| R5 | Category ID allocation has a race and repeated DB round trips | Medium | Create menu category | Open |
| R6 | PostgreSQL unique violations can surface as generic HTTP 500 | Medium | Writes with UNIQUE/PK constraints | Open |
| R7 | Admin cafe-settings update can overwrite a concurrent owner change | High | PATCH /admin/cafe-settings | Open |
| R8 | Transactions require one borrowed DB connection | High | Multi-statement writes | Open |
| R9 | Validation is inconsistent across body, params and query | Medium | Most routes | Open |
| R10 | Subscription/settings joins assume expected row cardinality | Medium | Auth/entitlement reads | Verify |
| R11 | Live routes depend on in-memory tickets/hub and WebSockets | High | Live/realtime endpoints | Open |
| R12 | Fastify + FastAPI DB pool sizes add together | Medium | Deployment / all migrated APIs | Open |
| R13 | Legacy menu-category schema fallback was removed; environments must be consistent | Medium | GET /menu/categories | Verify |


## 2. Detailed migration notes
### R1 - Tenant isolation must survive the port
Observed: Public menu reads resolve cafeSlug -> cafeId, then repository SQL filters with WHERE cafe_id = $1.
- Authenticated writes also scope SQL using request.cafe.cafeId, e.g. WHERE cafe_id = $1 AND id = $2.
Risk: A port that forgets the cafe filter can read or modify another tenant's data even if routing/authentication works.
When porting:
- Derive a trusted cafe scope before repository access.
- Keep cafe_id in every tenant-owned SELECT/UPDATE/DELETE unless the query is intentionally global.
- Add cross-tenant negative tests: a cafe-A identity must not access cafe-B rows.
### R2 - Client-selected cafe must be validated against membership
Observed: x-cafepos-cafe-id comes from the client.
- resolveCafeContext() accepts it only when the authenticated user's memberships contain that cafe with status = active.
Risk: Treating the header as trusted tenant identity would create a tenant-escape vulnerability.
When porting:
- Never use x-cafepos-cafe-id directly as authorization proof.
- Verify token -> load memberships -> resolve selected cafe -> construct trusted request context.
- Preserve 401 vs 403 behavior: invalid identity is authentication failure; valid identity without cafe access is authorization failure.
### R3 - Authentication cache may become stale
Observed: verifyAdminAccessToken() returns cached AdminAuthContext before touching PostgreSQL when a valid cache entry exists.
- The cached auth object includes cafe memberships.
Risk: If a membership is revoked, cached auth could temporarily disagree with PostgreSQL unless cache invalidation or a suitably short TTL handles it.
When porting:
- Verify authCacheTtlMs and cache invalidation behavior before reproducing the cache.
- Decide explicitly how quickly membership/role revocation must take effect.
- Do not introduce a second independent auth cache in FastAPI without understanding consistency requirements.
### R4 - Resource-limit check is a time-of-check/time-of-use race
Observed: assertCafeCanCreateMenuCategory() reads plan limits and current resource counts.
- The INSERT happens afterward, outside the same atomic enforcement mechanism.
Risk: Two simultaneous requests can both observe 9/10 categories, both pass, and create 11/10.
When porting:
- Do not assume a transaction alone automatically fixes this race.
- Choose an explicit enforcement strategy before porting plan-limited writes: locking, atomic counter/constraint design, or another DB-backed invariant.
- Add a concurrent-request test for hard limits.
### R5 - Category ID allocation has race + query-loop cost
Observed: getAvailableCategoryId() checks candidate IDs one-by-one with SELECT 1, up to 100 times.
- Two concurrent requests can both decide the same candidate ID is available.
- The database primary key UNIQUE (cafe_id, id) protects correctness.
Risk: The losing request can fail at INSERT; collisions also cause many sequential DB round trips.
When porting:
- Preserve the DB uniqueness invariant.
- Handle a collision as an expected conflict/retry case rather than an unexplained 500.
- Do not copy the 100-query loop into Python without deciding whether to keep or improve it.
### R6 - Raw PostgreSQL conflicts currently look like server errors
Observed: The global Fastify error handler maps errors without an HTTP statusCode to 500.
- PostgreSQL unique_violation code 23505 is not visibly translated in the inspected path.
Risk: Expected conflicts can become HTTP 500, making client behavior and monitoring noisy.
When porting:
- Repository/data-access layer may recognize PostgreSQL-specific errors.
- Translate them into domain errors; map domain errors to HTTP semantics at the HTTP/error boundary.
- For duplicate/conflict cases, prefer a meaningful 409 when appropriate.
### R7 - Cafe settings has a lost-update path for admins
Observed: For non-owner admins, the route first reads current protected fields, merges them into the admin payload, then calls a full settings UPSERT.
- updateCafeSettings() writes protected columns such as tax_percentage and upi_id.
Risk: An owner can update a protected value between the admin's read and write; the later admin write can restore the stale value.
When porting:
- Prefer an admin-specific UPDATE that does not write protected columns at all.
- Do not solve this by simply copying the read-modify-write flow.
- If full-row writes are required, use an explicit concurrency strategy such as row locking or optimistic versioning.
### R8 - Transactions are connection-scoped
Observed: updateCafeSettings() uses pool.connect(), BEGIN, multiple statements, COMMIT/ROLLBACK, then release().
Risk: Calling BEGIN and subsequent statements through independent pool.query() calls may use different physical connections and break transaction semantics.
When porting:
- Acquire one DB connection/session for the whole transaction.
- BEGIN -> all statements -> COMMIT on success.
- ROLLBACK on any failure, and always return/release the connection in finally-equivalent cleanup.
### R9 - Runtime validation is not uniform
Observed: Request bodies use Zod safeParse().
- Some path params use TypeScript casts such as request.params as { categoryId: string }.
- Public query values such as cafeSlug are checked manually.
Risk: The same API contract can be enforced differently across endpoints, making migration behavior drift easy.
When porting:
- Model body/query/path validation explicitly with Pydantic where practical.
- Preserve normalization rules such as trim(), integer-only values and numeric bounds.
- Do not assume a TypeScript cast was runtime validation.
### R10 - JOIN cardinality assumptions need DB constraints
Observed: Membership loading LEFT JOINs subscriptions and plans.
- If a cafe unexpectedly has multiple subscription rows, one membership can expand into multiple result rows and affect activeCafe logic.
Risk: Unexpected one-to-many data can duplicate logical objects and change application behavior.
When porting:
- Verify database constraints that enforce intended one-to-one relationships, especially cafe_subscriptions(cafe_id) where appropriate.
- Do not fix duplicate-result symptoms only in application code if the invariant belongs in the database.
### R11 - Live/realtime endpoints are coupled to process memory
Observed: Live routes depend on LiveTicketStore and LiveHub objects created in the Fastify process.
- WebSocket routes consume in-memory tickets and register clients with the in-process hub.
Risk: Moving only part of this flow to another service/process can break ticket visibility or realtime connection ownership.
When porting:
- Do not choose live endpoints as early migration candidates.
- Treat ticket storage, WebSocket ownership and cross-process coordination as an explicit architecture decision.
### R12 - Two services mean two DB pools
Observed: Fastify configures pg.Pool with max = 10.
- During migration, Fastify and FastAPI will both connect to the same PostgreSQL database.
Risk: Total potential connections are the sum of both services' pools, multiplied by process/instance count. A safe Fastify pool does not imply a safe combined deployment.
When porting:
- Calculate total possible DB connections across every Fastify and FastAPI process/instance.
- Keep headroom for migrations, admin tools and database maintenance.
- Set FastAPI pool size intentionally rather than accepting an arbitrary default.
### R13 - Schema consistency is a migration prerequisite
Observed: GET /menu/categories previously had a fallback for environments without is_active.
- That legacy fallback was removed during Day 1.
Risk: If any production/staging database still lacks the current schema, the migrated endpoint will fail.
When porting:
- Verify the schema migration is applied in every environment before routing traffic to FastAPI.
- Do not reintroduce legacy fallback in FastAPI unless there is a deliberate compatibility requirement.
## 3. Per-endpoint port checklist
- Tenant source identified: public slug, authenticated cafe context, or intentionally global.
- Every tenant-owned SQL statement is scoped by cafe_id (or equivalent trusted tenant key).
- Authentication, membership and role requirements match Fastify behavior.
- Entitlement, rate-limit and plan-limit checks have been identified.
- Request body, path params and query params have explicit runtime validation.
- All DB constraints relied on by the endpoint are known (PK, UNIQUE, FK).
- Expected PostgreSQL errors are translated into useful domain/HTTP errors.
- Any multi-statement write uses one connection and a real transaction.
- Concurrency behavior has been considered for check-then-write and read-modify-write flows.
- No in-memory Fastify-only dependency (LiveHub, ticket store, local cache) is silently required.
- FastAPI DB pool impact has been included in total production connection capacity.
- Success, invalid input, unauthorized/forbidden, not-found, conflict and cross-tenant cases are regression-tested.
## 4. Current low-risk first migration candidates
Identified on Day 1: GET /menu/categories, GET /menu/items, GET /menu/tables.
- Public, read-only, tenant-scoped, one simple query each, no transaction, no WebSocket dependency.
- GET /menu/categories is low-risk only after schema consistency is verified in every environment.
- Final first endpoint selection is intentionally left for the migration exercise.
## 5. Risks intentionally not fixed during Day 1
Day 1 is an understanding exercise. Items above are documented so they can be addressed deliberately when the relevant endpoint is migrated or when a prerequisite blocks safe migration.