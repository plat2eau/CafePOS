import type pg from 'pg'

async function runSchemaCheck(pool: pg.Pool, id: string, label: string, sql: string) {
  try {
    await pool.query(sql)

    return {
      id,
      label,
      ok: true,
      detail: 'Ready'
    }
  } catch (error) {
    return {
      id,
      label,
      ok: false,
      detail: error instanceof Error ? error.message : 'Query failed.'
    }
  }
}

export async function getSchemaReadinessReport(pool: pg.Pool) {
  const checks = await Promise.all([
    runSchemaCheck(pool, 'tables', 'Tables + menu schema', 'select id, label, is_active from public.tables limit 1'),
    runSchemaCheck(
      pool,
      'guest_sessions',
      'Guest session schema',
      'select id, table_id, guest_name, guest_phone, status from public.table_sessions limit 1'
    ),
    runSchemaCheck(
      pool,
      'orders_archive',
      'Orders archive schema',
      'select id, table_id, session_id, out_check_id, status, archived_at from public.orders limit 1'
    ),
    runSchemaCheck(
      pool,
      'out_checks',
      'Out checks schema',
      'select id, customer_name, customer_phone, status, closed_at from public.out_checks limit 1'
    ),
    runSchemaCheck(pool, 'admin_users', 'Admin account schema', 'select id, email, display_name from public.admin_users limit 1'),
    runSchemaCheck(
      pool,
      'cafe_memberships',
      'Cafe membership schema',
      'select id, cafe_id, user_id, role, status from public.cafe_memberships limit 1'
    ),
    runSchemaCheck(
      pool,
      'service_requests',
      'Service request schema',
      'select id, session_id, table_id, request_type, status from public.service_requests limit 1'
    )
  ])

  return {
    ok: checks.every((check) => check.ok),
    checks
  }
}
