import type pg from 'pg'

type MutationResult =
  | { ok: true; [key: string]: unknown }
  | { ok: false; code: string; message: string; status: number }

type PurchaseLineInput = {
  purchase_item_id: string
  item_name: string
  quantity: number
  unit: 'kg' | 'g' | 'litre' | 'ml' | 'pcs' | 'pack' | 'box'
  unit_price_cents: number
  line_total_cents: number
}

type PurchasePayload = {
  purchase: {
    vendor_id: string
    purchase_date: string
    invoice_number: string | null
    payment_status: 'unpaid' | 'partial' | 'paid'
    payment_method: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other' | null
    notes: string | null
    subtotal_cents: number
    tax_cents: number
    discount_cents: number
    total_cents: number
  }
  lines: PurchaseLineInput[]
}

function mutationError(message: string, status: number, code: string): MutationResult {
  return {
    ok: false,
    status,
    code,
    message
  }
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value
}

function toDateOnly(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value
}

function normalizeVendor(row: any) {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    is_active: row.is_active,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at)
  }
}

function normalizePurchaseItem(row: any) {
  return {
    id: row.id,
    name: row.name,
    is_active: row.is_active,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at)
  }
}

async function validatePurchasePayload(
  client: pg.Pool | pg.PoolClient,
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
    'select id, is_active from public.vendors where id = $1',
    [payload.purchase.vendor_id]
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
      where id = any($1::uuid[])
    `,
    [itemIds]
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
  purchaseId: string,
  lines: PurchaseLineInput[]
) {
  for (const line of lines) {
    await client.query(
      `
        insert into public.purchase_lines (
          purchase_id,
          purchase_item_id,
          item_name,
          quantity,
          unit,
          unit_price_cents,
          line_total_cents
        )
        values ($1, $2, $3, $4, $5, $6, $7)
      `,
      [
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

export async function getVendors(pool: pg.Pool) {
  const result = await pool.query(
    `
      select id, name, phone, address, notes, is_active, created_at, updated_at
      from public.vendors
      order by is_active desc, name asc
    `
  )

  return result.rows.map(normalizeVendor)
}

export async function getPurchaseItems(pool: pg.Pool) {
  const result = await pool.query(
    `
      select id, name, is_active, created_at, updated_at
      from public.purchase_items
      order by is_active desc, name asc
    `
  )

  return result.rows.map(normalizePurchaseItem)
}

export async function getPurchases(pool: pg.Pool, limit = 50) {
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
      join public.vendors on vendors.id = purchases.vendor_id
      order by purchases.purchase_date desc, purchases.created_at desc
      limit $1
    `,
    [limit]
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
            where purchase_id = any($1::uuid[])
            order by created_at asc
          `,
          [purchaseIds]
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

export async function getPurchasesData(pool: pg.Pool) {
  const [vendors, purchaseItems, purchases] = await Promise.all([
    getVendors(pool),
    getPurchaseItems(pool),
    getPurchases(pool)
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
  input: { address: string | null; name: string; notes: string | null; phone: string | null }
): Promise<MutationResult> {
  const vendor = await pool.query(
    `
      insert into public.vendors (name, phone, address, notes)
      values ($1, $2, $3, $4)
      returning id, name, phone, address, notes, is_active, created_at, updated_at
    `,
    [input.name.trim(), input.phone, input.address, input.notes]
  )

  return {
    ok: true,
    vendor: normalizeVendor(vendor.rows[0])
  }
}

export async function updateVendorStatus(
  pool: pg.Pool,
  input: { isActive: boolean; vendorId: string }
): Promise<MutationResult> {
  const vendor = await pool.query(
    `
      update public.vendors
      set is_active = $1,
          updated_at = now()
      where id = $2
      returning id, name, phone, address, notes, is_active, created_at, updated_at
    `,
    [input.isActive, input.vendorId]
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
  input: { name: string }
): Promise<MutationResult> {
  const purchaseItem = await pool.query(
    `
      insert into public.purchase_items (name)
      values ($1)
      returning id, name, is_active, created_at, updated_at
    `,
    [input.name.trim()]
  )

  return {
    ok: true,
    purchaseItem: normalizePurchaseItem(purchaseItem.rows[0])
  }
}

export async function updatePurchaseItemStatus(
  pool: pg.Pool,
  input: { isActive: boolean; itemId: string }
): Promise<MutationResult> {
  const purchaseItem = await pool.query(
    `
      update public.purchase_items
      set is_active = $1,
          updated_at = now()
      where id = $2
      returning id, name, is_active, created_at, updated_at
    `,
    [input.isActive, input.itemId]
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
  input: { createdBy: string; payload: PurchasePayload }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const validation = await validatePurchasePayload(client, input.payload)

    if (!validation.ok) {
      await client.query('rollback')
      return validation.result
    }

    const purchase = await client.query<{ id: string }>(
      `
        insert into public.purchases (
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
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        returning id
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
        input.createdBy
      ]
    )

    await insertPurchaseLines(client, purchase.rows[0].id, validation.normalizedLines)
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
  input: { payload: PurchasePayload; purchaseId: string }
): Promise<MutationResult> {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const existing = await client.query('select id from public.purchases where id = $1 for update', [
      input.purchaseId
    ])

    if (!existing.rows[0]) {
      await client.query('rollback')
      return mutationError('Could not update the purchase.', 404, 'purchase_not_found')
    }

    const validation = await validatePurchasePayload(client, input.payload)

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
        where id = $11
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
        input.purchaseId
      ]
    )
    await client.query('delete from public.purchase_lines where purchase_id = $1', [input.purchaseId])
    await insertPurchaseLines(client, input.purchaseId, validation.normalizedLines)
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
  input: { purchaseId: string }
): Promise<MutationResult> {
  const purchase = await pool.query('delete from public.purchases where id = $1 returning id', [
    input.purchaseId
  ])

  if (!purchase.rows[0]) {
    return mutationError('Could not remove the purchase.', 404, 'purchase_not_found')
  }

  return {
    ok: true,
    purchaseId: purchase.rows[0].id
  }
}
