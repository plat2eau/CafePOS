import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import {
  mutationError,
  normalizePurchaseItem,
  normalizeVendor,
  toDateOnly,
  toIso
} from './helpers.js'
import type { MutationResult, PurchaseLineInput, PurchasePayload } from './types.js'

async function validatePurchasePayload(
  client: pg.Pool | pg.PoolClient,
  context: CafeRequestContext,
  payload: PurchasePayload
): Promise<
  | { ok: true; normalizedLines: PurchaseLineInput[] }
  | { ok: false; result: MutationResult }
> {
  if (payload.lines.length === 0) {
    return {
      ok: false,
      result: mutationError('Add at least one purchase line.', 400, 'purchase_lines_required')
    }
  }

  const subtotalCents = payload.lines.reduce((sum, line) => sum + line.line_total_cents, 0)
  const totalCents =
    payload.purchase.subtotal_cents + payload.purchase.tax_cents - payload.purchase.discount_cents

  if (subtotalCents !== payload.purchase.subtotal_cents || totalCents !== payload.purchase.total_cents) {
    return {
      ok: false,
      result: mutationError('Purchase totals do not match the line items.', 400, 'invalid_purchase_total')
    }
  }

  const vendor = await client.query(
    'select id, is_active from public.vendors where cafe_id = $1 and id = $2',
    [context.cafeId, payload.purchase.vendor_id]
  )

  if (!vendor.rows[0]) {
    return {
      ok: false,
      result: mutationError('That vendor could not be found.', 404, 'vendor_not_found')
    }
  }

  if (!vendor.rows[0].is_active) {
    return {
      ok: false,
      result: mutationError('Choose an active vendor.', 400, 'vendor_inactive')
    }
  }

  const itemIds = Array.from(new Set(payload.lines.map((line) => line.purchase_item_id)))
  const items = await client.query<{ id: string; is_active: boolean; name: string }>(
    `
      select id, name, is_active
      from public.purchase_items
      where cafe_id = $1
        and id = any($2::uuid[])
    `,
    [context.cafeId, itemIds]
  )
  const itemById = new Map(items.rows.map((item) => [item.id, item]))
  const normalizedLines: PurchaseLineInput[] = []

  for (const line of payload.lines) {
    const item = itemById.get(line.purchase_item_id)

    if (!item || !item.is_active) {
      return {
        ok: false,
        result: mutationError('Choose active purchase items only.', 400, 'purchase_item_inactive')
      }
    }

    normalizedLines.push({
      ...line,
      item_name: item.name
    })
  }

  return {
    ok: true,
    normalizedLines
  }
}

async function insertPurchaseLines(
  client: pg.PoolClient,
  context: CafeRequestContext,
  purchaseId: string,
  lines: PurchaseLineInput[]
) {
  for (const line of lines) {
    await client.query(
      `
        insert into public.purchase_lines (
          cafe_id,
          purchase_id,
          purchase_item_id,
          item_name,
          quantity,
          unit,
          unit_price_cents,
          line_total_cents
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8)
      `,
      [
        context.cafeId,
        purchaseId,
        line.purchase_item_id,
        line.item_name,
        line.quantity,
        line.unit,
        line.unit_price_cents,
        line.line_total_cents
      ]
    )
  }
}

export async function getVendors(pool: pg.Pool, context: CafeRequestContext) {
  const result = await pool.query(
    `
      select id, name, phone, address, notes, is_active, created_at, updated_at
      from public.vendors
      where cafe_id = $1
      order by is_active desc, name asc
    `,
    [context.cafeId]
  )

  return result.rows.map(normalizeVendor)
}

export async function getPurchaseItems(pool: pg.Pool, context: CafeRequestContext) {
  const result = await pool.query(
    `
      select id, name, is_active, created_at, updated_at
      from public.purchase_items
      where cafe_id = $1
      order by is_active desc, name asc
    `,
    [context.cafeId]
  )

  return result.rows.map(normalizePurchaseItem)
}

export async function getPurchases(pool: pg.Pool, context: CafeRequestContext, limit = 50) {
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
      order by purchases.purchase_date desc, purchases.created_at desc
      limit $2
    `,
    [context.cafeId, limit]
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

  return purchases.rows.map((purchase) => ({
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
  }))
}

export async function getPurchasesData(pool: pg.Pool, context: CafeRequestContext) {
  const [vendors, purchaseItems, purchases] = await Promise.all([
    getVendors(pool, context),
    getPurchaseItems(pool, context),
    getPurchases(pool, context)
  ])

  return {
    generatedAt: new Date().toISOString(),
    vendors,
    purchaseItems,
    purchases
  }
}

export async function createVendor(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { address: string | null; name: string; notes: string | null; phone: string | null }
): Promise<MutationResult> {
  const vendor = await pool.query(
    `
      insert into public.vendors (cafe_id, name, phone, address, notes)
      values ($1, $2, $3, $4, $5)
      returning id, name, phone, address, notes, is_active, created_at, updated_at
    `,
    [context.cafeId, input.name.trim(), input.phone, input.address, input.notes]
  )

  return {
    ok: true,
    vendor: normalizeVendor(vendor.rows[0])
  }
}

export async function updateVendorStatus(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { isActive: boolean; vendorId: string }
): Promise<MutationResult> {
  const vendor = await pool.query(
    `
      update public.vendors
      set is_active = $1,
          updated_at = now()
      where cafe_id = $2
        and id = $3
      returning id, name, phone, address, notes, is_active, created_at, updated_at
    `,
    [input.isActive, context.cafeId, input.vendorId]
  )

  if (!vendor.rows[0]) {
    return mutationError('Could not update the vendor.', 404, 'vendor_not_found')
  }

  return {
    ok: true,
    vendor: normalizeVendor(vendor.rows[0])
  }
}

export async function createPurchaseItem(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { name: string }
): Promise<MutationResult> {
  const purchaseItem = await pool.query(
    `
      insert into public.purchase_items (cafe_id, name)
      values ($1, $2)
      returning id, name, is_active, created_at, updated_at
    `,
    [context.cafeId, input.name.trim()]
  )

  return {
    ok: true,
    purchaseItem: normalizePurchaseItem(purchaseItem.rows[0])
  }
}

export async function updatePurchaseItemStatus(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { isActive: boolean; itemId: string }
): Promise<MutationResult> {
  const purchaseItem = await pool.query(
    `
      update public.purchase_items
      set is_active = $1,
          updated_at = now()
      where cafe_id = $2
        and id = $3
      returning id, name, is_active, created_at, updated_at
    `,
    [input.isActive, context.cafeId, input.itemId]
  )

  if (!purchaseItem.rows[0]) {
    return mutationError('Could not update the purchase item.', 404, 'purchase_item_not_found')
  }

  return {
    ok: true,
    purchaseItem: normalizePurchaseItem(purchaseItem.rows[0])
  }
}

export async function createPurchase(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { createdBy: string; payload: PurchasePayload }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const validation = await validatePurchasePayload(client, context, input.payload)

    if (!validation.ok) {
      await client.query('rollback')
      return validation.result
    }

    const purchase = await client.query<{ id: string }>(
      `
        insert into public.purchases (
          cafe_id,
          vendor_id,
          purchase_date,
          invoice_number,
          payment_status,
          payment_method,
          notes,
          subtotal_cents,
          tax_cents,
          discount_cents,
          total_cents,
          created_by
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        returning id
      `,
      [
        context.cafeId,
        input.payload.purchase.vendor_id,
        input.payload.purchase.purchase_date,
        input.payload.purchase.invoice_number,
        input.payload.purchase.payment_status,
        input.payload.purchase.payment_method,
        input.payload.purchase.notes,
        input.payload.purchase.subtotal_cents,
        input.payload.purchase.tax_cents,
        input.payload.purchase.discount_cents,
        input.payload.purchase.total_cents,
        input.createdBy
      ]
    )

    await insertPurchaseLines(client, context, purchase.rows[0].id, validation.normalizedLines)
    await client.query('commit')

    return {
      ok: true,
      purchaseId: purchase.rows[0].id
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function updatePurchase(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { payload: PurchasePayload; purchaseId: string }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const existing = await client.query(
      'select id from public.purchases where cafe_id = $1 and id = $2 for update',
      [context.cafeId, input.purchaseId]
    )

    if (!existing.rows[0]) {
      await client.query('rollback')
      return mutationError('Could not update the purchase.', 404, 'purchase_not_found')
    }

    const validation = await validatePurchasePayload(client, context, input.payload)

    if (!validation.ok) {
      await client.query('rollback')
      return validation.result
    }

    await client.query(
      `
        update public.purchases
        set vendor_id = $1,
            purchase_date = $2,
            invoice_number = $3,
            payment_status = $4,
            payment_method = $5,
            notes = $6,
            subtotal_cents = $7,
            tax_cents = $8,
            discount_cents = $9,
            total_cents = $10,
            updated_at = now()
        where cafe_id = $11
          and id = $12
      `,
      [
        input.payload.purchase.vendor_id,
        input.payload.purchase.purchase_date,
        input.payload.purchase.invoice_number,
        input.payload.purchase.payment_status,
        input.payload.purchase.payment_method,
        input.payload.purchase.notes,
        input.payload.purchase.subtotal_cents,
        input.payload.purchase.tax_cents,
        input.payload.purchase.discount_cents,
        input.payload.purchase.total_cents,
        context.cafeId,
        input.purchaseId
      ]
    )
    await client.query(
      'delete from public.purchase_lines where cafe_id = $1 and purchase_id = $2',
      [context.cafeId, input.purchaseId]
    )
    await insertPurchaseLines(client, context, input.purchaseId, validation.normalizedLines)
    await client.query('commit')

    return {
      ok: true,
      purchaseId: input.purchaseId
    }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function deletePurchase(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: { purchaseId: string }
): Promise<MutationResult> {
  const purchase = await pool.query(
    'delete from public.purchases where cafe_id = $1 and id = $2 returning id',
    [context.cafeId, input.purchaseId]
  )

  if (!purchase.rows[0]) {
    return mutationError('Could not remove the purchase.', 404, 'purchase_not_found')
  }

  return {
    ok: true,
    purchaseId: purchase.rows[0].id
  }
}
