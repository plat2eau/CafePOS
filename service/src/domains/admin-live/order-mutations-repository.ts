import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { mutationError, type MutationResult, timedQuery } from './mutation-result.js'

export async function updateOrderStatus(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { nextStatus: string; orderId: string; tableId?: string | null }
): Promise<MutationResult> {
  const order = await pool.query<{ id: string; table_id: string | null }>(
    `
      select id, table_id
      from public.orders
      where cafe_id = $1
        and id = $2
        and archived_at is null
        and ($3::text is null or table_id = $3)
    `,
    [context.cafeId, input.orderId, input.tableId ?? null]
  )

  if (!order.rows[0]) {
    return mutationError(
      input.tableId ? 'That order could not be found for this table.' : 'That order could not be found.',
      404,
      'order_not_found'
    )
  }

  await pool.query(
    `
      update public.orders
      set status = $1,
          updated_at = now()
      where cafe_id = $2
        and id = $3
    `,
    [input.nextStatus, context.cafeId, input.orderId]
  )

  return { ok: true, tableId: order.rows[0].table_id }
}

export async function updateOrderItem(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { action: 'decrement' | 'remove'; itemId: string; orderId: string },
  traceId?: string
): Promise<MutationResult> {
  const result = await timedQuery(
    traceId,
    'updateOrderItem mutate item and recalculate order',
    pool.query<{
      item_existed: boolean
      order_existed: boolean
      table_id: string | null
      total_cents: number | null
    }>(
      `
        with target_order as (
          select id, table_id, status
          from public.orders
          where cafe_id = $1
            and id = $2
            and archived_at is null
        ),
        target_item as (
          select id, quantity, unit_price_cents, line_total_cents
          from public.order_items
          where cafe_id = $1
            and id = $3
            and order_id = $2
        ),
        updated_item as (
          update public.order_items
          set quantity = quantity - 1,
              line_total_cents = unit_price_cents * (quantity - 1)
          where cafe_id = $1
            and id in (
              select id
              from target_item
              where $4 = 'decrement'
                and quantity > 1
            )
          returning id
        ),
        deleted_item as (
          delete from public.order_items
          where cafe_id = $1
            and id in (
              select id
              from target_item
              where $4 = 'remove'
                or ($4 = 'decrement' and quantity <= 1)
            )
          returning id
        ),
        next_total as (
          select coalesce(
            sum(
              case
                when order_items.id = target_item.id and $4 = 'decrement' and target_item.quantity > 1
                  then target_item.line_total_cents - target_item.unit_price_cents
                when order_items.id = target_item.id then 0
                else order_items.line_total_cents
              end
            ),
            0
          )::integer as total_cents
          from target_order
          join public.order_items on order_items.cafe_id = $1
            and order_items.order_id = target_order.id
          left join target_item on target_item.id = order_items.id
        ),
        updated_order as (
          update public.orders
          set status = case
                when (select total_cents from next_total) = 0 then 'cancelled'
                else orders.status
              end,
              total_cents = (select total_cents from next_total),
              updated_at = now()
          where cafe_id = $1
            and id in (select id from target_order)
            and exists (select 1 from target_item)
          returning table_id, total_cents
        )
        select
          exists(select 1 from target_order) as order_existed,
          exists(select 1 from target_item) as item_existed,
          (select table_id from updated_order limit 1) as table_id,
          (select total_cents from updated_order limit 1) as total_cents
      `,
      [context.cafeId, input.orderId, input.itemId, input.action]
    )
  )
  const row = result.rows[0]

  if (!row?.order_existed) {
    return mutationError('That order could not be found.', 404, 'order_not_found')
  }

  if (!row.item_existed) {
    return mutationError('That order item could not be found.', 404, 'order_item_not_found')
  }

  return {
    ok: true,
    tableId: row.table_id,
    message:
      row.total_cents === 0
        ? 'Last item removed and order cancelled.'
        : input.action === 'decrement'
          ? 'Order item quantity updated.'
          : 'Order item removed.'
  }
}
