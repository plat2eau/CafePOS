import { logApiError } from '@/lib/api-errors'
import type {
  CreateOrRefreshTableSessionInput,
  CreateOrRefreshTableSessionResult,
  CreateTableServiceRequestInput,
  CreateTableServiceRequestResult,
  PlaceTableOrderInput,
  PlaceTableOrderResult,
  RestoreTableSessionInput,
  RestoreTableSessionResult
} from '@/lib/backend/types'
import { mutationError } from '@/lib/backend/supabase/admin-live-ordering'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import type { TableOrderIdentity } from '@/lib/table-session'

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

export async function createOrRefreshTableSession(
  input: CreateOrRefreshTableSessionInput
): Promise<CreateOrRefreshTableSessionResult> {
  const supabase = createServerSupabaseClient()
  const { tableId, currentSessionId, orderIdentity } = input

  const { data: table, error: tableError } = await supabase
    .from('tables')
    .select('id, is_active')
    .eq('id', tableId)
    .maybeSingle()

  if (tableError || !table) {
    logApiError('table.actions.createOrRefresh.loadTable', tableError)
    return {
      ok: false,
      message: 'This table does not exist in the database yet.'
    }
  }

  if (!table.is_active) {
    return {
      ok: false,
      message: 'This table is inactive right now.'
    }
  }

  const { data: existingSession, error: existingSessionError } = await supabase
    .from('table_sessions')
    .select('id, session_pin')
    .eq('table_id', tableId)
    .eq('status', 'active')
    .maybeSingle()

  if (existingSessionError) {
    logApiError('table.actions.createOrRefresh.loadExistingSession', existingSessionError)
    return {
      ok: false,
      message: 'Could not check the current session for this table.'
    }
  }

  const now = input.now ?? new Date().toISOString()
  const isCurrentGuestSession = existingSession?.id === currentSessionId

  if (existingSession && !isCurrentGuestSession) {
    if (!input.providedPin || !/^\d{4}$/.test(input.providedPin)) {
      return {
        ok: false,
        message: 'Enter the 4-digit session PIN to open this table.'
      }
    }

    if (input.providedPin !== existingSession.session_pin) {
      return {
        ok: false,
        message: 'That PIN is incorrect for this table.'
      }
    }
  }

  const sessionMutation = existingSession
    ? isCurrentGuestSession
      ? await supabase
          .from('table_sessions')
          .update({
            guest_name: orderIdentity.name,
            guest_phone: orderIdentity.phone,
            last_active_at: now
          })
          .eq('id', existingSession.id)
          .select('id')
          .single()
      : await supabase
          .from('table_sessions')
          .update({
            last_active_at: now
          })
          .eq('id', existingSession.id)
          .select('id')
          .single()
    : await supabase
        .from('table_sessions')
        .insert({
          table_id: tableId,
          guest_name: orderIdentity.name,
          guest_phone: orderIdentity.phone,
          session_pin: input.generateSessionPin(),
          last_active_at: now
        })
        .select('id')
        .single()

  if (sessionMutation.error || !sessionMutation.data) {
    logApiError('table.actions.createOrRefresh.saveSession', sessionMutation.error)
    return {
      ok: false,
      message: 'Could not save the guest session. Please try again.'
    }
  }

  return {
    ok: true,
    sessionId: sessionMutation.data.id,
    outcome: existingSession
      ? isCurrentGuestSession
        ? 'refreshed_current'
        : 'verified_existing'
      : 'created'
  }
}

export async function placeTableOrder(input: PlaceTableOrderInput): Promise<PlaceTableOrderResult> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before placing an order.'
    }
  }

  const supabase = createServerSupabaseClient()
  const { data: session, error: sessionError } = await supabase
    .from('table_sessions')
    .select('id, table_id, status, guest_name, guest_phone')
    .eq('id', input.currentSessionId)
    .eq('table_id', input.tableId)
    .eq('status', 'active')
    .maybeSingle()

  if (sessionError || !session) {
    logApiError('table.actions.placeOrder.loadSession', sessionError)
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

  const uniqueItemIds = Array.from(new Set(input.requestedItems.map((item) => item.itemId)))
  const { data: menuItems, error: menuItemsError } = await supabase
    .from('menu_items')
    .select('id, name, price_cents, half_price_cents, full_price_cents, is_available')
    .in('id', uniqueItemIds)

  if (menuItemsError || !menuItems) {
    logApiError('table.actions.placeOrder.loadMenuItems', menuItemsError)
    return {
      ok: false,
      message: 'Could not validate the selected menu items.'
    }
  }

  const menuItemMap = new Map(menuItems.map((item) => [item.id, item]))
  let totalCents = 0

  let normalizedOrderItems: Array<{
    menu_item_id: string
    portion: 'half' | 'full' | null
    item_name: string
    unit_price_cents: number
    quantity: number
    line_total_cents: number
  }> = []

  try {
    normalizedOrderItems = input.requestedItems.map((requestedItem) => {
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

      if (typeof unitPriceCents !== 'number' || !Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
        throw new Error(`Invalid unit price for item: ${requestedItem.itemId}`)
      }

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents

      return {
        menu_item_id: menuItem.id,
        portion,
        item_name: portion ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})` : menuItem.name,
        unit_price_cents: unitPriceCents,
        quantity: requestedItem.quantity,
        line_total_cents: lineTotalCents
      }
    })
  } catch (error) {
    logApiError('table.actions.placeOrder.normalizeItems', error)
    return {
      ok: false,
      message: 'One or more selected items are unavailable.'
    }
  }

  if (normalizedOrderItems.length === 0) {
    return {
      ok: false,
      message: 'Add at least one valid item to place an order.'
    }
  }

  const { data: createdOrder, error: orderError } = await supabase
    .from('orders')
    .insert({
      session_id: session.id,
      table_id: input.tableId,
      ordered_by_name: orderIdentity.name,
      ordered_by_phone: orderIdentity.phone,
      note: input.note || null,
      total_cents: totalCents
    })
    .select('id')
    .single()

  if (orderError || !createdOrder) {
    logApiError('table.actions.placeOrder.createOrder', orderError)
    return {
      ok: false,
      message: 'Could not create the order. Please try again.'
    }
  }

  const { error: orderItemsError } = await supabase
    .from('order_items')
    .insert(
      normalizedOrderItems.map((item) => ({
        order_id: createdOrder.id,
        ...item
      }))
    )

  if (orderItemsError) {
    const { error: cleanupError } = await supabase.from('orders').delete().eq('id', createdOrder.id)
    if (cleanupError) {
      logApiError('table.actions.placeOrder.cleanupOrderAfterItemsFailure', cleanupError)
    }
    logApiError('table.actions.placeOrder.createOrderItems', orderItemsError)

    return {
      ok: false,
      message: 'Could not save the order items. Please try again.'
    }
  }

  const { error: touchSessionError } = await supabase
    .from('table_sessions')
    .update({
      last_active_at: new Date().toISOString()
    })
    .eq('id', session.id)
  if (touchSessionError) {
    logApiError('table.actions.placeOrder.touchSession', touchSessionError)
  }

  return {
    ok: true,
    orderId: createdOrder.id,
    orderIdentity
  }
}

export async function createTableServiceRequest(
  input: CreateTableServiceRequestInput
): Promise<CreateTableServiceRequestResult> {
  if (!input.currentSessionId) {
    return {
      ok: false,
      message: 'Start your table session before requesting help.'
    }
  }

  const supabase = createServerSupabaseClient()
  const { data: session, error: sessionError } = await supabase
    .from('table_sessions')
    .select('id, table_id, status')
    .eq('id', input.currentSessionId)
    .eq('table_id', input.tableId)
    .eq('status', 'active')
    .maybeSingle()

  if (sessionError || !session) {
    logApiError('table.actions.createServiceRequest.loadSession', sessionError)
    return {
      ok: false,
      message: 'Your session is no longer active. Please refresh and try again.'
    }
  }

  const { error: requestError } = await supabase
    .from('service_requests')
    .insert({
      session_id: session.id,
      table_id: input.tableId,
      request_type: input.requestType,
      note: input.note || null
    })

  if (requestError) {
    logApiError('table.actions.createServiceRequest.createRequest', requestError)
    return {
      ok: false,
      message: 'Could not notify the staff right now. Please try again.'
    }
  }

  const { error: touchSessionError } = await supabase
    .from('table_sessions')
    .update({
      last_active_at: new Date().toISOString()
    })
    .eq('id', session.id)
  if (touchSessionError) {
    logApiError('table.actions.createServiceRequest.touchSession', touchSessionError)
  }

  return {
    ok: true
  }
}

export async function restoreTableSession({
  tableId,
  sessionId
}: RestoreTableSessionInput): Promise<RestoreTableSessionResult> {
  const supabase = createServerSupabaseClient()
  const { data: session, error } = await supabase
    .from('table_sessions')
    .select('id, table_id, status, guest_name, guest_phone')
    .eq('id', sessionId)
    .eq('table_id', tableId)
    .eq('status', 'active')
    .maybeSingle()

  if (error || !session) {
    return mutationError('That table session is no longer active.', 404, {
      code: 'table_session_not_active',
      context: 'table.session.restore.post.loadSession',
      cause: error
    })
  }

  return {
    ok: true,
    session: {
      id: session.id,
      guest_name: session.guest_name,
      guest_phone: session.guest_phone
    }
  }
}
