import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { resolveBusinessDayRange } from './report-time.js'

type ReportRangeInput = {
  date?: string | null
  timezone?: string | null
}

type DailySalesRow = {
  cancelled_order_count: number
  cancelled_value_cents: number
  gross_sales_cents: number
  net_sales_cents: number
  order_count: number
  table_order_count: number
  table_sales_cents: number
  out_order_count: number
  out_order_sales_cents: number
}

type ItemSalesRow = {
  item_name: string
  order_count: number
  quantity: number
  revenue_cents: number
}

const emptyDailySales: DailySalesRow = {
  cancelled_order_count: 0,
  cancelled_value_cents: 0,
  gross_sales_cents: 0,
  net_sales_cents: 0,
  order_count: 0,
  table_order_count: 0,
  table_sales_cents: 0,
  out_order_count: 0,
  out_order_sales_cents: 0
}

export async function getDailySalesReport(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: ReportRangeInput
) {
  const range = resolveBusinessDayRange(input)
  const result = await pool.query<DailySalesRow>(
    `
      select
        count(*) filter (where status <> 'cancelled')::int as order_count,
        count(*) filter (where status = 'cancelled')::int as cancelled_order_count,
        coalesce(sum(total_cents), 0)::int as gross_sales_cents,
        coalesce(sum(total_cents) filter (where status <> 'cancelled'), 0)::int as net_sales_cents,
        coalesce(sum(total_cents) filter (where status = 'cancelled'), 0)::int as cancelled_value_cents,
        count(*) filter (where status <> 'cancelled' and table_id is not null)::int as table_order_count,
        coalesce(sum(total_cents) filter (where status <> 'cancelled' and table_id is not null), 0)::int
          as table_sales_cents,
        count(*) filter (where status <> 'cancelled' and table_id is null)::int as out_order_count,
        coalesce(sum(total_cents) filter (where status <> 'cancelled' and table_id is null), 0)::int
          as out_order_sales_cents
      from public.orders
      where cafe_id = $1
        and created_at >= $2
        and created_at < $3
    `,
    [context.cafeId, range.startAt, range.endAt]
  )
  const row = result.rows[0] ?? emptyDailySales

  return {
    ok: true,
    cafeId: context.cafeId,
    range,
    totals: {
      cancelledOrderCount: row.cancelled_order_count,
      cancelledValueCents: row.cancelled_value_cents,
      grossSalesCents: row.gross_sales_cents,
      netSalesCents: row.net_sales_cents,
      orderCount: row.order_count,
      outOrderCount: row.out_order_count,
      outOrderSalesCents: row.out_order_sales_cents,
      tableOrderCount: row.table_order_count,
      tableSalesCents: row.table_sales_cents
    }
  }
}

export async function getItemSalesReport(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: ReportRangeInput
) {
  const range = resolveBusinessDayRange(input)
  const result = await pool.query<ItemSalesRow>(
    `
      select
        order_items.item_name,
        sum(order_items.quantity)::int as quantity,
        sum(order_items.line_total_cents)::int as revenue_cents,
        count(distinct orders.id)::int as order_count
      from public.orders
      join public.order_items on order_items.cafe_id = orders.cafe_id
        and order_items.order_id = orders.id
      where orders.cafe_id = $1
        and orders.created_at >= $2
        and orders.created_at < $3
        and orders.status <> 'cancelled'
      group by order_items.item_name
      order by revenue_cents desc, quantity desc, order_items.item_name asc
    `,
    [context.cafeId, range.startAt, range.endAt]
  )

  return {
    ok: true,
    cafeId: context.cafeId,
    range,
    items: result.rows.map((row) => ({
      itemName: row.item_name,
      orderCount: row.order_count,
      quantity: row.quantity,
      revenueCents: row.revenue_cents
    }))
  }
}
