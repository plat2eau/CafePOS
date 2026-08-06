import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { mutationError, timedQuery, toIso } from './helpers.js'
import type { MutationResult } from './types.js'

async function fetchOrdersWithItems(
  pool: pg.Pool,
  context: CafeRequestContext,
  outCheckId: string
) {
  const orders = await pool.query(
    `
      select
        id,
        table_id,
        out_check_id,
        created_at,
        status,
        note,
        total_cents,
        session_id,
        ordered_by_name,
        ordered_by_phone
      from public.orders
      where cafe_id = $1
        and out_check_id = $2
      order by created_at asc
    `,
    [context.cafeId, outCheckId]
  )
  const orderIds = orders.rows.map((order) => order.id)
  const items =
    orderIds.length > 0
      ? await pool.query(
          `
            select
              id,
              order_id,
              menu_item_id,
              item_name,
              portion,
              quantity,
              unit_price_cents,
              line_total_cents
            from public.order_items
            where cafe_id = $1
              and order_id = any($2::uuid[])
          `,
          [context.cafeId, orderIds]
        )
      : { rows: [] }
  const itemsByOrderId = new Map<string, unknown[]>()

  for (const item of items.rows) {
    const list = itemsByOrderId.get(item.order_id) ?? []
    list.push({
      id: item.id,
      menu_item_id: item.menu_item_id,
      item_name: item.item_name,
      portion: item.portion,
      quantity: item.quantity,
      unit_price_cents: item.unit_price_cents,
      line_total_cents: item.line_total_cents
    })
    itemsByOrderId.set(item.order_id, list)
  }

  return orders.rows.map((order) => ({
    id: order.id,
    table_id: order.table_id,
    out_check_id: order.out_check_id,
    created_at: toIso(order.created_at),
    status: order.status,
    note: order.note,
    total_cents: order.total_cents,
    session_id: order.session_id,
    guest_name: null,
    ordered_by_name: order.ordered_by_name,
    ordered_by_phone: order.ordered_by_phone ?? '',
    items: itemsByOrderId.get(order.id) ?? []
  }))
}

export async function getOutCheckReceipt(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { outCheckId: string }
): Promise<MutationResult> {
  const outCheck = await pool.query<{ id: string; customer_name: string }>(
    `
      select id, customer_name
      from public.out_checks
      where cafe_id = $1
        and id = $2
    `,
    [context.cafeId, input.outCheckId]
  )

  if (!outCheck.rows[0]) {
    return mutationError('That out check could not be found.', 404, 'out_check_not_found')
  }

  const orders = await fetchOrdersWithItems(pool, context, input.outCheckId)

  if (orders.length === 0) {
    return mutationError(
      'Could not load the out-check orders.',
      500,
      'out_check_orders_load_failed'
    )
  }

  return {
    ok: true,
    guestName: outCheck.rows[0].customer_name,
    orders
  }
}

export async function closeOutCheck(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { outCheckId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'closeOutCheck close cascade',
    pool.query<{ closed_count: number; existing_status: string | null }>(
      `
        with target as (
          select id, status
          from public.out_checks
          where cafe_id = $1
            and id = $2
        ),
        closed as (
          update public.out_checks
          set status = 'closed',
              closed_at = now()
          where cafe_id = $1
            and id in (select id from target where status = 'open')
          returning id
        ),
        archived_orders as (
          update public.orders
          set status = case when status = 'cancelled' then 'cancelled' else 'served' end,
              archived_at = now(),
              updated_at = now()
          where cafe_id = $1
            and out_check_id in (select id from closed)
            and archived_at is null
          returning id
        )
        select
          (select count(*)::integer from closed) as closed_count,
          (select status from target limit 1) as existing_status
      `,
      [context.cafeId, input.outCheckId]
    )
  )
  const row = result.rows[0]

  if (!row?.existing_status) {
    return mutationError('That out check could not be found.', 404, 'out_check_not_found')
  }

  if (row.closed_count === 0) {
    return mutationError(
      'Could not close the out check. It may already be closed.',
      400,
      'out_check_close_failed'
    )
  }

  return { ok: true }
}

export async function transferOutCheckToTab(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { outCheckId: string; tabAccountId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'transferOutCheckToTab transfer cascade',
    pool.query<{
      account_exists: boolean
      amount_cents: number
      duplicate_exists: boolean
      order_count: number
      target_out_check_exists: boolean
      out_check_exists: boolean
    }>(
      `
        with duplicate_charge as (
          select id
          from public.tab_charges
          where cafe_id = $1
            and out_check_id = $2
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
        open_out_check as (
          select id
          from public.out_checks
          where cafe_id = $1
            and id = $2
            and status = 'open'
          for update
        ),
        target_out_check as (
          select id
          from public.out_checks
          where cafe_id = $1
            and id = $2
          limit 1
        ),
        charge_totals as (
          select
            coalesce(sum(total_cents), 0)::integer as amount_cents,
            count(*)::integer as order_count
          from public.orders
          where cafe_id = $1
            and out_check_id = $2
            and archived_at is null
            and status <> 'cancelled'
        ),
        inserted_charge as (
          insert into public.tab_charges (
            cafe_id,
            tab_account_id,
            source_type,
            out_check_id,
            amount_cents,
            order_count
          )
          select $1, $3, 'out_check', $2, charge_totals.amount_cents, charge_totals.order_count
          from charge_totals
          where not exists (select 1 from duplicate_charge)
            and exists (select 1 from active_account)
            and exists (select 1 from open_out_check)
            and charge_totals.amount_cents > 0
            and charge_totals.order_count > 0
          on conflict (out_check_id) where out_check_id is not null do nothing
          returning id
        ),
        closed_out_check as (
          update public.out_checks
          set status = 'closed',
              closed_at = now()
          where cafe_id = $1
            and id = $2
            and exists (select 1 from inserted_charge)
          returning id
        ),
        archived_orders as (
          update public.orders
          set status = case when status = 'cancelled' then 'cancelled' else 'served' end,
              archived_at = now(),
              updated_at = now()
          where cafe_id = $1
            and out_check_id = $2
            and archived_at is null
            and exists (select 1 from inserted_charge)
          returning id
        )
        select
          exists(select 1 from duplicate_charge) as duplicate_exists,
          exists(select 1 from active_account) as account_exists,
          exists(select 1 from target_out_check) as target_out_check_exists,
          exists(select 1 from open_out_check) as out_check_exists,
          (select amount_cents from charge_totals) as amount_cents,
          (select order_count from charge_totals) as order_count
      `,
      [context.cafeId, input.outCheckId, input.tabAccountId]
    )
  )
  const row = result.rows[0]

  if (row?.duplicate_exists) return { ok: true }
  if (!row?.account_exists) return mutationError('Tab account could not be found.', 404, 'tab_not_found')
  if (!row.target_out_check_exists) {
    return mutationError('That out check could not be found.', 404, 'out_check_not_found')
  }
  if (!row.out_check_exists) {
    return mutationError(
      'Out check could not be found or is already closed.',
      400,
      'out_check_tab_transfer_failed'
    )
  }
  if (row.amount_cents <= 0 || row.order_count <= 0) {
    return mutationError('There is no positive tab balance to transfer.', 400, 'tab_transfer_empty')
  }

  return { ok: true }
}
