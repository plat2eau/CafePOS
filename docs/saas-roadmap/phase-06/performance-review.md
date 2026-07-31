# Phase 06 Performance Review

## Tenant-First Index Pass

Existing tenant-first indexes cover:

- active sessions by cafe/table/status
- active sessions by cafe/status/activity
- orders by cafe/date
- orders by cafe/status/date
- order items by cafe/order
- menu availability by cafe
- purchases by cafe/purchase date
- tab charges and payments by cafe/account/date
- audit logs by cafe/date

Phase 06 adds indexes for:

- tab/outstanding exports by cafe and updated date, with charge/payment totals using existing
  tenant/account/date indexes
- support-console staff/contact lookups by cafe, role, and status
- recent audit lookups by cafe, action, and date

## Slow Query Review Procedure

Before expanding production pilots:

1. Capture representative requests for dashboard, daily sales, item sales, orders CSV, purchases CSV,
   tabs CSV, and support cafe details.
2. Run each query with production-like tenant row counts in staging.
3. Confirm `EXPLAIN (ANALYZE, BUFFERS)` uses tenant-first indexes before large scans.
4. Record any query over the agreed threshold with route, cafe row counts, plan summary, and owner.
5. Add only targeted forward migrations for missing indexes.

## Initial Thresholds

- Admin dashboard: under 500 ms for pilot cafes.
- Daily sales report: under 500 ms for 30 days of pilot traffic.
- Item sales report: under 750 ms for 30 days of pilot traffic.
- CSV export response start: under 1 second for pilot-scale cafes.
- Support cafe detail: under 500 ms.

These thresholds should be revised after real pilot traffic is available.
