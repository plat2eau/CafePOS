# Stability audit — 2026-10-05

Scope: service startup/shutdown, PostgreSQL connection handling and transaction cleanup, live WebSockets and tickets, rate limiting, monitoring, and frontend backend-request deadlines. This is a local code audit with short failure probes, not a production or soak test. No application changes were made during this audit.

## Findings

Update: the two P1 findings below were fixed after adding regression tests and observing failures. WebSocket admission now handles rejection and skips closed sockets. Each PostgreSQL client now retains an error handler during checkout; transport errors reject pending queries and pg-pool discards the disconnected client on release. The new tests verify failure isolation, healthy admission, pending-query rejection, replacement acquisition, and stable listener counts. The P2 findings remain open.

### P1: WebSocket admission database errors can terminate the service

`service/src/live/route-helpers.ts:114` starts a database lookup with `void ...then(...)` and no rejection handler. Both WebSocket routes call this helper and return immediately. The installed WebSocket plugin catches promises returned by handlers; it cannot catch this detached promise.

Trigger: a database timeout/disconnect while a valid live ticket is being exchanged for a socket. Result: an unhandled rejection can terminate Node rather than rejecting just that socket.

Verified: an isolated Node 22.23.2 process called the actual helper with a pool whose query rejects. The process exited with code 1 and the simulated database error. No real database or external network was used.

Recommendation: return/await the admission promise through the route, or catch it explicitly, log the failure, and close the affected socket. Check that the socket remains open before registering it after the lookup.

Short verification: reject the admission lookup; assert that the socket closes, no client is registered, and the service still answers `/health`. Also close a socket while the lookup is pending and ensure it is never registered afterward.

### P1: Checked-out PostgreSQL clients lack error handlers

Manual `pool.connect()` paths, including `service/src/domains/auth/repository.ts:139`, attach no client error listener. The installed `pg-pool` removes its idle error listener when handing out a client (`node_modules/pg-pool/index.js:344`). The installed pg client emits an `error` event on transport failure after rejecting active queries (`node_modules/pg/lib/client.js:410`). An awaited query and a pool error listener therefore do not protect a checked-out client from an unhandled error event.

Trigger: network failure during a transaction or another manually checked-out operation. Result: potential process termination despite repository try/catch blocks. This finding is based on the application and installed dependency source; a real network interruption was not tested.

Recommendation: centralize checked-out client acquisition/error handling, preserve the request error, and destroy clients whose connection or rollback failed. Avoid layering different listener policies across individual repositories.

Short verification: inject a transport error into a checked-out client in an isolated child process; assert the process survives, the operation fails, the client is discarded, and a subsequent operation acquires a usable replacement.

### P2: Shutdown hooks are not invoked on termination signals

`service/src/server.ts` has no SIGTERM/SIGINT handler calling `app.close()`. `service/src/app.ts` has cleanup hooks, and the WebSocket plugin has a preClose hook, but normal Node signal termination does not run them automatically.

Trigger: deployment restart or process termination during an order/payment request. Result: in-flight work can be interrupted and live sockets abruptly dropped; clients may not know whether a mutation committed.

Recommendation: handle termination once, stop accepting work, call `app.close()`, and impose a bounded shutdown deadline. Ensure startup failures also close partially initialized resources; `buildApp()` currently runs outside the startup try/catch.

Short verification: spawn the server against controlled dependencies, start a delayed request, send SIGTERM, and verify completion or a deliberate bounded shutdown with cleanup. Do not retry non-idempotent mutations blindly.

### P2: Monitoring requests have no application deadline or concurrency bound

`service/src/infra/monitoring/error-monitor.ts:74` launches a fetch for each captured error without an abort signal or concurrency limit. `app/src/lib/error-monitoring-server.ts:40` awaits a similarly unbounded fetch. Rejection handlers prevent unhandled rejections but do not bound pending work.

Trigger: a slow monitoring destination during an error burst. Result: monitoring requests can accumulate in the backend, and frontend monitoring handling can remain pending until transport defaults intervene.

Recommendation: use explicit short deadlines and a small concurrency cap or bounded queue; drop excess monitoring events rather than letting reporting degrade application availability.

Short verification: mock a stalled destination, advance fake time, and verify cancellation and a bounded number of active sends during an error burst.

### P2: Expired tenant rate-limit entries never leave memory

`service/src/domains/entitlements/rate-limit.ts:8` stores buckets in a module-level Map. Expired entries are replaced only when the same key is used again; entries for departed cafe/user pairs are never pruned. The clear function is used by tests, not a runtime cleanup policy.

Trigger: distinct cafe/user pairs accumulate over the lifetime of a process. Result: memory scales with all historical keys rather than active keys. This is gradual growth, not evidence of an imminent crash at current traffic.

Recommendation: prune expired entries periodically or during bounded opportunistic sweeps, and define a maximum entry policy.

Short verification: create many unique keys, advance a fake clock beyond the window, trigger cleanup, and verify expired entries are removed while active limits remain correct.

## Existing protections and limits

- The earlier idle-pool error handler is present and its regression test passes.
- Database connection acquisition has a 5-second timeout; queries and statements have 30-second timeouts.
- Frontend backend HTTP requests have an explicit deadline (10 seconds by default).
- `/health` and `/ready` already separate process liveness from database readiness.
- Live sockets have heartbeat cleanup; live tickets are pruned on access and creation.
- Reviewed manual client acquisitions use finally blocks to release clients. Rollback failure can still mask the original error; failure-aware discard should be included in the shared client handling fix.
- The log from the original incident used Node 24, while package.json declares Node 22. Use the declared runtime for deployment and verification. This mismatch does not explain the missing error handler.

Verification run: database-pool, live-hub-tenant-scope, and error-monitor unit suites passed (5 tests total, under one second). These existing tests do not cover the new findings. No deployment restart policy or production alert configuration was verified.

Suggested order: fix the two process-crash paths first; then bounded shutdown, monitoring deadlines/concurrency, and rate-limit pruning. All proposed regressions can be short deterministic tests; none requires a long-running stability test.
