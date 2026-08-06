import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { mutationError, type MutationResult, timedQuery } from './mutation-result.js'

export async function clearTableSession(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { sessionId: string; tableId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'clearTableSession close session cascade',
    pool.query<{ closed_count: number; existing_status: string | null }>(
      `
        with target as (
          select id, status
          from public.table_sessions
          where cafe_id = $1
            and id = $2
            and table_id = $3
        ),
        closed as (
          update public.table_sessions
          set status = 'closed',
              closed_at = now(),
              closed_reason = 'Cleared by staff'
          where cafe_id = $1
            and id in (select id from target where status = 'active')
          returning id
        ),
        archived_orders as (
          update public.orders
          set archived_at = now(),
              updated_at = now()
          where cafe_id = $1
            and session_id in (select id from closed)
            and archived_at is null
          returning id
        ),
        resolved_requests as (
          update public.service_requests
          set status = 'resolved',
              resolved_at = now()
          where cafe_id = $1
            and session_id in (select id from closed)
            and status = 'open'
          returning id
        )
        select
          (select count(*)::integer from closed) as closed_count,
          (select status from target limit 1) as existing_status
      `,
      [context.cafeId, input.sessionId, input.tableId]
    )
  )
  const row = result.rows[0]

  if (!row?.existing_status) {
    return mutationError('Table session could not be found.', 404, 'session_not_found')
  }

  if (row.closed_count === 0) {
    return mutationError('Table session is not active.', 400, 'session_inactive')
  }

  return { ok: true }
}
