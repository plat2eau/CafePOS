import type pg from 'pg'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { logDbTiming, mutationError, type MutationResult, timedQuery } from './mutation-result.js'

type MenuItemRow = {
  id: string
  name: string
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  is_available: boolean
}

export async function createAdminOrder(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: any,
  traceId?: string
): Promise<MutationResult> {
  const connectStartedAt = performance.now()
  const client = await pool.connect()
  logDbTiming(traceId, 'createAdminOrder pool.connect', connectStartedAt)

  try {
    let transactionStarted = false
    const beginTransaction = async () => {
      if (transactionStarted) return
      await timedQuery(traceId, 'createAdminOrder begin', client.query('begin'))
      transactionStarted = true
    }
    let sessionId: string | null = null
    let outCheckId: string | null = input.outCheckId ?? null
    let createdSession = false
    let createdOutCheck = false
    let customerName = input.customerName || 'Guest'
    let customerPhone = input.customerPhone || ''

    if (input.orderType === 'table') {
      const table = await timedQuery(
        traceId,
        'createAdminOrder select table',
        client.query('select id, is_active from public.tables where cafe_id = $1 and id = $2', [
          context.cafeId,
          input.tableId
        ])
      )

      if (!table.rows[0]) {
        return mutationError('That table could not be found.', 404, 'table_not_found')
      }

      if (!table.rows[0].is_active) {
        return mutationError('That table is inactive right now.', 400, 'table_inactive')
      }

      const existing = await timedQuery(
        traceId,
        'createAdminOrder select active table session',
        client.query(
          `
            select id
            from public.table_sessions
            where cafe_id = $1
              and table_id = $2
              and status = 'active'
            limit 1
          `,
          [context.cafeId, input.tableId]
        )
      )
      sessionId = existing.rows[0]?.id ?? null

      if (!sessionId) {
        await beginTransaction()
        const created = await timedQuery(
          traceId,
          'createAdminOrder insert table session',
          client.query<{ id: string }>(
            `
              insert into public.table_sessions (
                cafe_id,
                table_id,
                guest_name,
                guest_phone,
                last_active_at
              )
              values ($1, $2, $3, $4, now())
              returning id
            `,
            [context.cafeId, input.tableId, customerName.trim() || 'Guest', customerPhone.trim() || null]
          )
        )
        sessionId = created.rows[0].id
        createdSession = true
      }
    } else if (outCheckId) {
      const outCheck = await timedQuery(
        traceId,
        'createAdminOrder select out_check',
        client.query(
          `
            select id, customer_name, customer_phone, status
            from public.out_checks
            where cafe_id = $1
              and id = $2
          `,
          [context.cafeId, outCheckId]
        )
      )

      if (!outCheck.rows[0]) {
        return mutationError('That out check could not be found.', 404, 'out_check_not_found')
      }

      if (outCheck.rows[0].status !== 'open') {
        return mutationError('That out check is already closed.', 400, 'out_check_closed')
      }

      customerName = outCheck.rows[0].customer_name
      customerPhone = outCheck.rows[0].customer_phone ?? ''
    } else {
      await beginTransaction()
      const outCheck = await timedQuery(
        traceId,
        'createAdminOrder insert out_check',
        client.query<{ id: string }>(
          `
            insert into public.out_checks (cafe_id, customer_name, customer_phone)
            values ($1, $2, $3)
            returning id
          `,
          [context.cafeId, customerName, customerPhone || null]
        )
      )
      outCheckId = outCheck.rows[0].id
      createdOutCheck = true
    }

    const normalizedItems = await buildAdminOrderItems(client, context, input, traceId)
    const totalCents = normalizedItems.reduce((sum, item) => sum + item.lineTotalCents, 0)

    if (normalizedItems.length === 0) {
      if (transactionStarted) {
        await timedQuery(traceId, 'createAdminOrder rollback empty order', client.query('rollback'))
      }
      return mutationError('Add at least one item to the order.', 400, 'order_items_required')
    }

    await timedQuery(
      traceId,
      'createAdminOrder insert order with items',
      client.query<{ id: string }>(
        `
          with created_order as (
            insert into public.orders (
              cafe_id,
              order_type,
              session_id,
              table_id,
              out_check_id,
              ordered_by_name,
              ordered_by_phone,
              note,
              total_cents
            )
            values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            returning cafe_id, id
          ),
          inserted_items as (
            insert into public.order_items (
              cafe_id,
              order_id,
              menu_item_id,
              item_name,
              portion,
              unit_price_cents,
              quantity,
              line_total_cents
            )
            select
              created_order.cafe_id,
              created_order.id,
              items.menu_item_id,
              items.item_name,
              items.portion,
              items.unit_price_cents,
              items.quantity,
              items.line_total_cents
            from created_order
            cross join jsonb_to_recordset($10::jsonb) as items(
              menu_item_id text,
              item_name text,
              portion text,
              unit_price_cents integer,
              quantity integer,
              line_total_cents integer
            )
            returning order_id
          )
          select id from created_order
        `,
        [
          context.cafeId,
          input.orderType,
          input.orderType === 'table' ? sessionId : null,
          input.orderType === 'table' ? input.tableId : null,
          input.orderType === 'out' ? outCheckId : null,
          input.orderType === 'table' ? 'Admin' : customerName,
          input.orderType === 'table' ? '' : customerPhone,
          input.note,
          totalCents,
          JSON.stringify(
            normalizedItems.map((item) => ({
              menu_item_id: item.menuItemId,
              item_name: item.itemName,
              portion: item.portion,
              unit_price_cents: item.unitPriceCents,
              quantity: item.quantity,
              line_total_cents: item.lineTotalCents
            }))
          )
        ]
      )
    )

    if (transactionStarted) {
      await timedQuery(traceId, 'createAdminOrder commit', client.query('commit'))
    }

    return {
      ok: true,
      outCheckId,
      createdSession,
      createdOutCheck,
      revalidateTableId: input.orderType === 'table' ? input.tableId ?? null : null
    }
  } catch {
    await timedQuery(
      traceId,
      'createAdminOrder rollback error',
      client.query('rollback').catch(() => undefined)
    )
    return mutationError('One or more selected items are unavailable.', 400, 'order_item_unavailable')
  } finally {
    client.release()
  }
}

async function buildAdminOrderItems(
  client: pg.PoolClient,
  context: CafeRequestContext,
  input: any,
  traceId?: string
) {
  const uniqueItemIds = Array.from(new Set((input.items ?? []).map((item: any) => item.itemId)))
  const menuItems =
    uniqueItemIds.length > 0
      ? await timedQuery(
          traceId,
          'createAdminOrder select menu_items',
          client.query<MenuItemRow>(
            `
              select id, name, price_cents, half_price_cents, full_price_cents, is_available
              from public.menu_items
              where cafe_id = $1
                and id = any($2::text[])
            `,
            [context.cafeId, uniqueItemIds]
          )
        )
      : { rows: [] }
  const menuItemMap = new Map(menuItems.rows.map((item) => [item.id, item]))
  const normalizedItems: Array<{
    itemName: string
    lineTotalCents: number
    menuItemId: string | null
    portion: 'half' | 'full' | null
    quantity: number
    unitPriceCents: number
  }> = []

  for (const requestedItem of input.items ?? []) {
    const menuItem = menuItemMap.get(requestedItem.itemId)

    if (!menuItem || !menuItem.is_available) {
      throw new Error('Invalid menu item.')
    }

    const portionEnabled =
      (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
    let portion = requestedItem.portion

    if (!portion && portionEnabled) portion = 'full'

    const unitPriceCents =
      portion === 'half'
        ? menuItem.half_price_cents
        : portion === 'full'
          ? menuItem.full_price_cents
          : menuItem.price_cents

    if (typeof unitPriceCents !== 'number') throw new Error('Invalid menu item price.')

    normalizedItems.push({
      menuItemId: menuItem.id,
      portion,
      itemName: portion
        ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})`
        : menuItem.name,
      unitPriceCents,
      quantity: requestedItem.quantity,
      lineTotalCents: unitPriceCents * requestedItem.quantity
    })
  }

  for (const customItem of input.customItems ?? []) {
    normalizedItems.push({
      menuItemId: null,
      portion: null,
      itemName: customItem.name,
      unitPriceCents: customItem.unitPriceCents,
      quantity: customItem.quantity,
      lineTotalCents: customItem.unitPriceCents * customItem.quantity
    })
  }

  return normalizedItems
}
