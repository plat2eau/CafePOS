import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { toDateOnly, toIso } from './helpers.js'
import { getPurchaseItems, getVendors } from './repository.js'

const DEFAULT_PURCHASE_PAGE_SIZE = 25
const MAX_PURCHASE_PAGE_SIZE = 100

export type PurchasePaginationInput = {
  page?: number
  pageSize?: number
}

function normalizePurchasePagination(input: PurchasePaginationInput = {}) {
  const page = Number.isInteger(input.page) && input.page && input.page > 0 ? input.page : 1
  const pageSize =
    Number.isInteger(input.pageSize) && input.pageSize && input.pageSize > 0
      ? Math.min(input.pageSize, MAX_PURCHASE_PAGE_SIZE)
      : DEFAULT_PURCHASE_PAGE_SIZE

  return { page, pageSize }
}

export async function getPurchases(pool: pg.Pool, context: CafeRequestContext, limit = 50) {
  const result = await getPurchasesPage(pool, context, {
    page: 1,
    pageSize: limit
  })

  return result.purchases
}

export async function getPurchasesPage(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: PurchasePaginationInput = {}
) {
  const { page, pageSize } = normalizePurchasePagination(input)
  const totalResult = await pool.query<{ total: string }>(
    'select count(*)::text as total from public.purchases where cafe_id = $1',
    [context.cafeId]
  )
  const total = Number(totalResult.rows[0]?.total ?? 0)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const normalizedPage = Math.min(page, pageCount)
  const offset = (normalizedPage - 1) * pageSize
  const purchases = await pool.query(
    `
      select
        purchases.id,
        purchases.vendor_id,
        vendors.name as vendor_name,
        purchases.purchase_date,
        purchases.invoice_number,
        purchases.payment_status,
        purchases.payment_method,
        purchases.notes,
        purchases.subtotal_cents,
        purchases.tax_cents,
        purchases.discount_cents,
        purchases.total_cents,
        purchases.created_at,
        purchases.updated_at
      from public.purchases
      join public.vendors on vendors.cafe_id = purchases.cafe_id
        and vendors.id = purchases.vendor_id
      where purchases.cafe_id = $1
      order by purchases.purchase_date desc, purchases.created_at desc, purchases.id desc
      limit $2
      offset $3
    `,
    [context.cafeId, pageSize, offset]
  )
  const purchaseIds = purchases.rows.map((purchase) => purchase.id)
  const lines =
    purchaseIds.length > 0
      ? await pool.query(
          `
            select
              id,
              purchase_id,
              purchase_item_id,
              item_name,
              quantity,
              unit,
              unit_price_cents,
              line_total_cents
            from public.purchase_lines
            where cafe_id = $1
              and purchase_id = any($2::uuid[])
            order by created_at asc
          `,
          [context.cafeId, purchaseIds]
        )
      : { rows: [] }
  const linesByPurchaseId = new Map<string, unknown[]>()

  for (const line of lines.rows) {
    const purchaseLines = linesByPurchaseId.get(line.purchase_id) ?? []
    purchaseLines.push({
      id: line.id,
      purchase_item_id: line.purchase_item_id,
      item_name: line.item_name,
      quantity: Number(line.quantity),
      unit: line.unit,
      unit_price_cents: line.unit_price_cents,
      line_total_cents: line.line_total_cents
    })
    linesByPurchaseId.set(line.purchase_id, purchaseLines)
  }

  return {
    purchases: purchases.rows.map((purchase) => ({
      id: purchase.id,
      vendor_id: purchase.vendor_id,
      vendor_name: purchase.vendor_name,
      purchase_date: toDateOnly(purchase.purchase_date),
      invoice_number: purchase.invoice_number,
      payment_status: purchase.payment_status,
      payment_method: purchase.payment_method,
      notes: purchase.notes,
      subtotal_cents: purchase.subtotal_cents,
      tax_cents: purchase.tax_cents,
      discount_cents: purchase.discount_cents,
      total_cents: purchase.total_cents,
      created_at: toIso(purchase.created_at),
      updated_at: toIso(purchase.updated_at),
      lines: linesByPurchaseId.get(purchase.id) ?? []
    })),
    pagination: {
      page: normalizedPage,
      pageSize,
      total,
      pageCount
    }
  }
}

export async function getPurchasesData(
  pool: pg.Pool,
  context: CafeRequestContext,
  paginationInput: PurchasePaginationInput = {}
) {
  const [vendors, purchaseItems, purchasesPage] = await Promise.all([
    getVendors(pool, context),
    getPurchaseItems(pool, context),
    getPurchasesPage(pool, context, paginationInput)
  ])

  return {
    generatedAt: new Date().toISOString(),
    vendors,
    purchaseItems,
    purchases: purchasesPage.purchases,
    pagination: purchasesPage.pagination
  }
}
