'use server'

import { revalidatePath } from 'next/cache'
import { logApiError } from '@/lib/api-errors'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export type OnlineOrderActionState = {
  status: 'idle' | 'success' | 'error'
  message?: string
}

type RequestedOrderItem = {
  itemId: string
  quantity: number
  portion: 'half' | 'full' | null
}

function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

function normalizeOrderItems(rawValue: string): RequestedOrderItem[] {
  try {
    const parsed = JSON.parse(rawValue) as Array<{
      itemId?: string
      quantity?: number
      portion?: string
    }>

    return parsed
      .map((entry) => {
        const portion: RequestedOrderItem['portion'] =
          entry.portion === 'half' || entry.portion === 'full'
            ? entry.portion
            : null

        return {
          itemId: String(entry.itemId ?? '').trim(),
          quantity: Number(entry.quantity ?? 0),
          portion
        }
      })
      .filter((entry) => entry.itemId && Number.isInteger(entry.quantity) && entry.quantity > 0)
  } catch {
    return []
  }
}

function parseRequestedAt(value: string) {
  const normalized = value.trim()
  if (!normalized) return null

  const date = new Date(normalized)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export async function createOnlineOrderRequest(
  _prevState: OnlineOrderActionState,
  formData: FormData
): Promise<OnlineOrderActionState> {
  const mode = String(formData.get('mode') ?? '').trim()
  const customerName = String(formData.get('customerName') ?? '').trim()
  const customerPhone = normalizePhone(String(formData.get('customerPhone') ?? ''))
  const requestedAt = parseRequestedAt(String(formData.get('requestedAt') ?? ''))
  const partySize = Number(formData.get('partySize') ?? 0)
  const seatingPreference = String(formData.get('seatingPreference') ?? '').trim()
  const deliveryAddress = String(formData.get('deliveryAddress') ?? '').trim()
  const note = String(formData.get('note') ?? '').trim()
  const requestedItems = normalizeOrderItems(String(formData.get('items') ?? ''))

  if (mode !== 'reservation' && mode !== 'takeaway' && mode !== 'delivery') {
    return { status: 'error', message: 'Choose reservation, takeaway, or delivery.' }
  }

  if (!customerName || !/^\d{10}$/.test(customerPhone)) {
    return { status: 'error', message: 'Enter your name and a valid 10-digit phone number.' }
  }

  if (requestedItems.length === 0) {
    return { status: 'error', message: 'Add at least one item before placing the request.' }
  }

  if (mode === 'reservation' && (!Number.isInteger(partySize) || partySize <= 0)) {
    return { status: 'error', message: 'Enter the party size for the reservation.' }
  }

  if (mode === 'delivery' && !deliveryAddress) {
    return { status: 'error', message: 'Enter the delivery address.' }
  }

  const supabase = createServerSupabaseClient()
  const uniqueItemIds = Array.from(new Set(requestedItems.map((item) => item.itemId)))
  const { data: menuItems, error: menuItemsError } = await supabase
    .from('menu_items')
    .select('id, name, price_cents, half_price_cents, full_price_cents, is_available')
    .in('id', uniqueItemIds)

  if (menuItemsError || !menuItems) {
    logApiError('onlineOrder.create.loadMenuItems', menuItemsError)
    return { status: 'error', message: 'Could not validate the selected menu items.' }
  }

  const menuItemMap = new Map(menuItems.map((item) => [item.id, item]))
  let totalCents = 0
  let normalizedItems: Array<{
    menu_item_id: string
    item_name: string
    portion: 'half' | 'full' | null
    unit_price_cents: number
    quantity: number
    line_total_cents: number
  }> = []

  try {
    normalizedItems = requestedItems.map((requestedItem) => {
      const menuItem = menuItemMap.get(requestedItem.itemId)

      if (!menuItem || !menuItem.is_available) {
        throw new Error('Unavailable item selected.')
      }

      const portionEnabled = (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
      let portion = requestedItem.portion

      if (portion && !portionEnabled) {
        throw new Error('Invalid portion selected.')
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
        throw new Error('Invalid menu price.')
      }

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents

      return {
        menu_item_id: menuItem.id,
        item_name: portion ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})` : menuItem.name,
        portion,
        unit_price_cents: unitPriceCents,
        quantity: requestedItem.quantity,
        line_total_cents: lineTotalCents
      }
    })
  } catch (error) {
    logApiError('onlineOrder.create.normalizeItems', error)
    return { status: 'error', message: 'One or more selected items are unavailable.' }
  }

  const { data: request, error: requestError } = await supabase
    .from('online_order_requests')
    .insert({
      mode,
      customer_name: customerName,
      customer_phone: customerPhone,
      requested_at: requestedAt,
      party_size: mode === 'reservation' ? partySize : null,
      seating_preference: mode === 'reservation' ? seatingPreference || null : null,
      delivery_address: mode === 'delivery' ? deliveryAddress : null,
      note: note || null,
      total_cents: totalCents
    })
    .select('id')
    .single()

  if (requestError || !request) {
    logApiError('onlineOrder.create.request', requestError)
    return { status: 'error', message: 'Could not submit the request. Please try again.' }
  }

  const { error: itemsError } = await supabase
    .from('online_order_request_items')
    .insert(
      normalizedItems.map((item) => ({
        online_order_request_id: request.id,
        ...item
      }))
    )

  if (itemsError) {
    await supabase.from('online_order_requests').delete().eq('id', request.id)
    logApiError('onlineOrder.create.items', itemsError)
    return { status: 'error', message: 'Could not save the selected items. Please try again.' }
  }

  revalidatePath('/admin/sessions')

  return {
    status: 'success',
    message: 'Request sent. The cafe team will confirm it shortly.'
  }
}
