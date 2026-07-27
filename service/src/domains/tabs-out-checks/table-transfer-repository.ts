import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { mutationError, timedQuery } from './helpers.js'
import type { MutationResult } from './types.js'

export async function transferTableSessionToTab(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { sessionId: string; tabAccountId: string; tableId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'transferTableSessionToTab transfer cascade',
    pool.query<{
      account_exists: boolean
      amount_cents: number
      duplicate_exists: boolean
      order_count: number
      session_exists: boolean
      target_session_exists: boolean
    }>(
      `
        with duplicate_charge as (
          select id
          from public.tab_charges
          where cafe_id = $1
            and table_session_id = $2
          limit 1
        ),
        active_account as (
          select id
          from public.tab_accounts
          where cafe_id = $1
            and id = $3
            and is_active = true
          for update
        ),
        active_session as (
          select id
          from public.table_sessions
          where cafe_id = $1
            and id = $2
            and table_id = $4
            and status = 'active'
          for update
        ),
        target_session as (
          select id
          from public.table_sessions
          where cafe_id = $1
            and id = $2
            and table_id = $4
          limit 1
        ),
        charge_totals as (
          select
            coalesce(sum(total_cents), 0)::integer as amount_cents,
            count(*)::integer as order_count
          from public.orders
          where cafe_id = $1
            and session_id = $2
            and table_id = $4
            and archived_at is null
            and status <> 'cancelled'
        ),
        inserted_charge as (
          insert into public.tab_charges (
            cafe_id,
            tab_account_id,
            source_type,
            table_session_id,
            amount_cents,
            order_count
          )
          select $1, $3, 'table_session', $2, charge_totals.amount_cents, charge_totals.order_count
          from charge_totals
          where not exists (select 1 from duplicate_charge)
            and exists (select 1 from active_account)
            and exists (select 1 from active_session)
            and charge_totals.amount_cents > 0
            and charge_totals.order_count > 0
          on conflict (table_session_id) where table_session_id is not null do nothing
          returning id
        ),
        closed_session as (
          update public.table_sessions
          set status = 'closed',
              closed_at = now(),
              closed_reason = 'Transferred to tab'
          where cafe_id = $1
            and id = $2
            and exists (select 1 from inserted_charge)
          returning id
        ),
        archived_orders as (
          update public.orders
          set archived_at = now(),
              updated_at = now()
          where cafe_id = $1
            and session_id = $2
            and table_id = $4
            and archived_at is null
            and exists (select 1 from inserted_charge)
          returning id
        ),
        resolved_requests as (
          update public.service_requests
          set status = 'resolved',
              resolved_at = now()
          where cafe_id = $1
            and session_id = $2
            and status = 'open'
            and exists (select 1 from inserted_charge)
          returning id
        )
        select
          exists(select 1 from duplicate_charge) as duplicate_exists,
          exists(select 1 from active_account) as account_exists,
          exists(select 1 from target_session) as target_session_exists,
          exists(select 1 from active_session) as session_exists,
          (select amount_cents from charge_totals) as amount_cents,
          (select order_count from charge_totals) as order_count
      `,
      [context.cafeId, input.sessionId, input.tabAccountId, input.tableId]
    )
  )
  const row = result.rows[0]

  if (row?.duplicate_exists) return { ok: true }
  if (!row?.account_exists) return mutationError('Tab account could not be found.', 404, 'tab_not_found')
  if (!row.target_session_exists) {
    return mutationError('Table session could not be found.', 404, 'table_session_not_found')
  }
  if (!row.session_exists) {
    return mutationError(
      'Table session could not be found or is already closed.',
      400,
      'table_session_tab_transfer_failed'
    )
  }
  if (row.amount_cents <= 0 || row.order_count <= 0) {
    return mutationError('There is no positive tab balance to transfer.', 400, 'tab_transfer_empty')
  }

  return { ok: true }
}
