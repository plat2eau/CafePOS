import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { buildCsv } from './csv.js'
import { resolveDashboardRange } from './dashboard-helpers.js'

type ExportInput = {
  fromTimestamp?: number | string | null
  generatedAt?: Date
  timezone?: string
  toTimestamp?: number | string | null
}

type CafeRow = {
  name: string
  slug: string
}

async function getCafe(pool: pg.Pool, cafeId: string) {
  const result = await pool.query<CafeRow>('select slug, name from public.cafes where id = $1', [cafeId])

  return result.rows[0] ?? { name: cafeId, slug: cafeId }
}

function metadataRows(cafe: CafeRow, context: CafeRequestContext, generatedAt: Date) {
  return [
    ['generated_at', generatedAt.toISOString()],
    ['cafe_id', context.cafeId],
    ['cafe_slug', cafe.slug],
    ['cafe_name', cafe.name],
    []
  ]
}

function centsToMoney(value: number | string | null | undefined) {
  const cents = typeof value === 'number' ? value : Number(value ?? 0)

  return (cents / 100).toFixed(2)
}

export async function exportOrdersCsv(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: ExportInput = {}
) {
  const range = resolveDashboardRange(input)
  const [cafe, orders] = await Promise.all([
    getCafe(pool, context.cafeId),
    pool.query(
      `
        select id, order_type, table_id, out_check_id, status, ordered_by_name,
          ordered_by_phone, total_cents, created_at
        from public.orders
        where cafe_id = $1
          and created_at >= $2
          and created_at < $3
        order by created_at desc, id asc
      `,
      [context.cafeId, range.startAt, range.endAt]
    )
  ])

  return buildCsv(
    ['field', 'value'],
    [
      ...metadataRows(cafe, context, input.generatedAt ?? new Date()),
      ['order_id', 'order_type', 'table_id', 'out_check_id', 'status', 'customer_name', 'customer_phone', 'total_money', 'created_at'],
      ...orders.rows.map((order) => [
        order.id,
        order.order_type,
        order.table_id,
        order.out_check_id,
        order.status,
        order.ordered_by_name,
        order.ordered_by_phone,
        centsToMoney(order.total_cents),
        order.created_at.toISOString()
      ])
    ]
  )
}

export async function exportPurchasesCsv(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: ExportInput = {}
) {
  const range = resolveDashboardRange(input)
  const [cafe, purchases] = await Promise.all([
    getCafe(pool, context.cafeId),
    pool.query(
      `
        select purchases.id, vendors.name as vendor_name, purchases.purchase_date,
          purchases.invoice_number, purchases.payment_status, purchases.payment_method,
          purchases.subtotal_cents, purchases.tax_cents, purchases.discount_cents,
          purchases.total_cents, purchases.created_at
        from public.purchases
        join public.vendors on vendors.cafe_id = purchases.cafe_id
          and vendors.id = purchases.vendor_id
        where purchases.cafe_id = $1
          and purchases.purchase_date >= $2::date
          and purchases.purchase_date <= $3::date
        order by purchases.purchase_date desc, purchases.created_at desc
      `,
      [context.cafeId, range.fromDate, range.toDate]
    )
  ])

  return buildCsv(
    ['field', 'value'],
    [
      ...metadataRows(cafe, context, input.generatedAt ?? new Date()),
      ['purchase_id', 'vendor_name', 'purchase_date', 'invoice_number', 'payment_status', 'payment_method', 'subtotal_money', 'tax_money', 'discount_money', 'total_money', 'created_at'],
      ...purchases.rows.map((purchase) => [
        purchase.id,
        purchase.vendor_name,
        purchase.purchase_date,
        purchase.invoice_number,
        purchase.payment_status,
        purchase.payment_method,
        centsToMoney(purchase.subtotal_cents),
        centsToMoney(purchase.tax_cents),
        centsToMoney(purchase.discount_cents),
        centsToMoney(purchase.total_cents),
        purchase.created_at.toISOString()
      ])
    ]
  )
}

export async function exportTabsCsv(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: ExportInput = {}
) {
  const range = resolveDashboardRange(input)
  const [cafe, tabs] = await Promise.all([
    getCafe(pool, context.cafeId),
    pool.query(
      `
        select
          tab_accounts.id,
          tab_accounts.name,
          tab_accounts.phone,
          tab_accounts.is_active,
          coalesce(charges.total_cents, 0)::int - coalesce(payments.total_cents, 0)::int
            as outstanding_cents,
          tab_accounts.created_at,
          tab_accounts.updated_at
        from public.tab_accounts
        left join lateral (
          select sum(amount_cents)::int as total_cents
          from public.tab_charges
          where cafe_id = tab_accounts.cafe_id
            and tab_account_id = tab_accounts.id
        ) as charges on true
        left join lateral (
          select sum(amount_cents)::int as total_cents
          from public.tab_payments
          where cafe_id = tab_accounts.cafe_id
            and tab_account_id = tab_accounts.id
        ) as payments on true
        where tab_accounts.cafe_id = $1
          and tab_accounts.updated_at >= $2
          and tab_accounts.updated_at < $3
        order by outstanding_cents desc, tab_accounts.name asc
      `,
      [context.cafeId, range.startAt, range.endAt]
    )
  ])

  return buildCsv(
    ['field', 'value'],
    [
      ...metadataRows(cafe, context, input.generatedAt ?? new Date()),
      ['tab_id', 'name', 'phone', 'is_active', 'outstanding_money', 'created_at', 'updated_at'],
      ...tabs.rows.map((tab) => [
        tab.id,
        tab.name,
        tab.phone,
        tab.is_active,
        centsToMoney(tab.outstanding_cents),
        tab.created_at.toISOString(),
        tab.updated_at.toISOString()
      ])
    ]
  )
}
