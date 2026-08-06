import type {
  PlaceTableOrderRequest,
  PlaceTableOrderResponse,
  TableOrderIdentity
} from '@cafepos/backend-contract'
import type pg from 'pg'

import type { GuestTenantScope } from './session-repository.js'

export {
  createOrRefreshTableSession,
  createTableServiceRequest,
  getTableOrderingPageData,
  restoreTableSession
} from './session-repository.js'

type MenuItemRow = {
  id: string
  name: string
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  is_available: boolean
}

function getValidatedOrderIdentity(name: string, phone: string | null): TableOrderIdentity | null {
  const normalizedName = name.trim()
  const normalizedPhone = (phone ?? '').replace(/\D/g, '')

  if (!normalizedName || !/^\d{10}$/.test(normalizedPhone)) {
    return null
  }

  return {
    name: normalizedName,
    phone: normalizedPhone
  }
}

function logDbTiming(_traceId: string | undefined, _label: string, _startedAt: number) {
  return undefined
}

async function timedQuery<T>(
  traceId: string | undefined,
  label: string,
  query: Promise<T>
): Promise<T> {
  return query.finally(() => logDbTiming(traceId, label, performance.now()))
}

export async function placeTableOrder(
  pool: pg.Pool,
  scope: GuestTenantScope,
  input: PlaceTableOrderRequest,
  traceId?: string
): Promise<PlaceTableOrderResponse> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before placing an order.'
    }
  }

  if (input.requestedItems.length === 0) {
    return {
      ok: false,
      message: 'Add at least one valid item to place an order.'
    }
  }

  try {
    const uniqueItemIds = Array.from(new Set(input.requestedItems.map((item) => item.itemId)))
    const [sessionResult, menuResult] = await Promise.all([
      timedQuery(
        traceId,
        'placeTableOrder select active session',
        pool.query<{
          cafe_id: string
          id: string
          guest_name: string
          guest_phone: string | null
        }>(
          `
            select cafe_id, id, guest_name, guest_phone
            from public.table_sessions
            where cafe_id = $1
              and id = $2
              and table_id = $3
              and status = 'active'
            limit 1
          `,
          [scope.cafeId, input.currentSessionId, input.tableId]
        )
      ),
      timedQuery(
        traceId,
        'placeTableOrder select menu_items',
        pool.query<MenuItemRow>(
          `
            select id, name, price_cents, half_price_cents, full_price_cents, is_available
            from public.menu_items
            where cafe_id = $1
              and id = any($2::text[])
          `,
          [scope.cafeId, uniqueItemIds]
        )
      )
    ])
    const session = sessionResult.rows[0]

    if (!session) {
      return {
        ok: false,
        message: 'Your session is no longer active. Please refresh your session and try again.'
      }
    }

    const orderIdentity =
      input.storedIdentity ?? getValidatedOrderIdentity(session.guest_name, session.guest_phone)

    if (!orderIdentity) {
      return {
        ok: false,
        message: 'Your order identity is missing. Reopen the table and try again.'
      }
    }

    const menuItemMap = new Map(menuResult.rows.map((item) => [item.id, item]))
    let totalCents = 0
    const normalizedItems = input.requestedItems.map((requestedItem) => {
      const menuItem = menuItemMap.get(requestedItem.itemId)

      if (!menuItem || !menuItem.is_available) {
        throw new Error(`Invalid or unavailable item: ${requestedItem.itemId}`)
      }

      const portionEnabled =
        (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
      let portion = requestedItem.portion

      if (portion && !portionEnabled) {
        throw new Error(`Portion selection is not available for item: ${requestedItem.itemId}`)
      }

      if (!portion && portionEnabled) {
        portion = 'full'
      }

      const unitPriceCents =
        portion === 'half'
          ? menuItem.half_price_cents
          : portion === 'full'
            ? menuItem.full_price_cents
            : menuItem.price_cents

      if (typeof unitPriceCents !== 'number' || unitPriceCents < 0) {
        throw new Error(`Invalid unit price for item: ${requestedItem.itemId}`)
      }

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents

      return {
        menuItemId: menuItem.id,
        portion,
        itemName: portion
          ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})`
          : menuItem.name,
        unitPriceCents,
        quantity: requestedItem.quantity,
        lineTotalCents
      }
    })

    if (normalizedItems.length === 0) {
      return {
        ok: false,
        message: 'Add at least one valid item to place an order.'
      }
    }

    const orderResult = await timedQuery(
      traceId,
      'placeTableOrder insert order with items and touch session',
      pool.query<{ id: string }>(
        `
          with active_session as (
            select cafe_id, id
            from public.table_sessions
            where cafe_id = $1
              and id = $2
              and table_id = $3
              and status = 'active'
            limit 1
          ),
          created_order as (
            insert into public.orders (
              cafe_id,
              session_id,
              table_id,
              ordered_by_name,
              ordered_by_phone,
              note,
              total_cents
            )
            select cafe_id, id, $3, $4, $5, $6, $7
            from active_session
            returning cafe_id, id
          ),
          inserted_items as (
            insert into public.order_items (
              cafe_id,
              order_id,
              menu_item_id,
              portion,
              item_name,
              unit_price_cents,
              quantity,
              line_total_cents
            )
            select
              created_order.cafe_id,
              created_order.id,
              items.menu_item_id,
              items.portion,
              items.item_name,
              items.unit_price_cents,
              items.quantity,
              items.line_total_cents
            from created_order
            cross join jsonb_to_recordset($8::jsonb) as items(
              menu_item_id text,
              portion text,
              item_name text,
              unit_price_cents integer,
              quantity integer,
              line_total_cents integer
            )
            returning order_id
          ),
          touched_session as (
            update public.table_sessions
            set last_active_at = now()
            where cafe_id = $1
              and id in (select id from active_session)
            returning id
          )
          select id from created_order
        `,
        [
          scope.cafeId,
          session.id,
          input.tableId,
          orderIdentity.name,
          orderIdentity.phone,
          input.note || null,
          totalCents,
          JSON.stringify(
            normalizedItems.map((item) => ({
              menu_item_id: item.menuItemId,
              portion: item.portion,
              item_name: item.itemName,
              unit_price_cents: item.unitPriceCents,
              quantity: item.quantity,
              line_total_cents: item.lineTotalCents
            }))
          )
        ]
      )
    )
    if (!orderResult.rows[0]) {
      return {
        ok: false,
        message: 'Your session is no longer active. Please refresh your session and try again.'
      }
    }
    const orderId = orderResult.rows[0].id

    return {
      ok: true,
      orderId,
      orderIdentity
    }
  } catch {
    return {
      ok: false,
      message: 'One or more selected items are unavailable.'
    }
  }
}
