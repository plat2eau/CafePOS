'use server'

import { cookies } from 'next/headers'
import {
  generateSessionPin,
  getValidatedOrderIdentity,
  normalizeOrderItems,
  normalizePhone,
  normalizePin,
  revalidateTableWorkflow,
  setTableOrderIdentityCookie
} from '@/features/table-actions/helpers'
import { backend } from '@/lib/backend'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieOptions,
  getTableSessionCookieName,
  parseTableOrderIdentityCookie
} from '@/lib/table-session'

type ActionState = {
  status: 'idle' | 'success' | 'error'
  message?: string
}

export type GuestSessionActionState = ActionState
export type PlaceOrderActionState = ActionState
export type ServiceRequestActionState = ActionState

export async function createOrRefreshTableSession(
  tableId: string,
  cafeSlug: string | null,
  _prevState: GuestSessionActionState,
  formData: FormData
): Promise<GuestSessionActionState> {
  const name = String(formData.get('name') ?? '').trim()
  const phone = normalizePhone(String(formData.get('phone') ?? ''))
  const providedPin = normalizePin(String(formData.get('pin') ?? ''))
  const orderIdentity = getValidatedOrderIdentity(name, phone)

  if (!orderIdentity) {
    return {
      status: 'error',
      message: 'Please enter a valid name and 10-digit phone number.'
    }
  }

  const cookieStore = await cookies()
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId, cafeSlug))?.value

  const result = await backend.tableSessions.createOrRefreshSession({
    cafeSlug: cafeSlug ?? undefined,
    tableId,
    currentSessionId,
    orderIdentity,
    providedPin,
    generateSessionPin
  })

  if (!result.ok) {
    return {
      status: 'error',
      message: result.message
    }
  }

  cookieStore.set(
    getTableSessionCookieName(tableId, cafeSlug),
    result.sessionId,
    getTableSessionCookieOptions()
  )
  await setTableOrderIdentityCookie(tableId, orderIdentity, cafeSlug)

  revalidateTableWorkflow(tableId, true, cafeSlug)

  return {
    status: 'success',
    message:
      result.outcome === 'refreshed_current'
        ? 'Your table session was refreshed.'
        : result.outcome === 'verified_existing'
          ? 'PIN verified. This table session is now open on this device.'
          : 'Your table session has started.'
  }
}

export async function placeOrderForTable(
  tableId: string,
  cafeSlug: string | null,
  _prevState: PlaceOrderActionState,
  formData: FormData
): Promise<PlaceOrderActionState> {
  const rawItems = String(formData.get('items') ?? '')
  const note = String(formData.get('note') ?? '').trim()
  const requestedItems = normalizeOrderItems(rawItems)

  if (requestedItems.length === 0) {
    return {
      status: 'error',
      message: 'Add at least one item to place an order.'
    }
  }

  const cookieStore = await cookies()
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId, cafeSlug))?.value
  const storedIdentity = parseTableOrderIdentityCookie(
    cookieStore.get(getTableOrderIdentityCookieName(tableId, cafeSlug))?.value
  )

  const result = await backend.orders.placeTableOrder({
    cafeSlug: cafeSlug ?? undefined,
    tableId,
    currentSessionId,
    storedIdentity,
    requestedItems,
    note
  })

  if (!result.ok) {
    return {
      status: 'error',
      message: result.message
    }
  }

  if (!storedIdentity) {
    await setTableOrderIdentityCookie(tableId, result.orderIdentity, cafeSlug)
  }

  revalidateTableWorkflow(tableId, true, cafeSlug)

  return {
    status: 'success',
    message: 'Order placed successfully.'
  }
}

export async function createServiceRequestForTable(
  tableId: string,
  cafeSlug: string | null,
  _prevState: ServiceRequestActionState,
  formData: FormData
): Promise<ServiceRequestActionState> {
  const requestType = String(formData.get('requestType') ?? '').trim()
  const note = String(formData.get('note') ?? '').trim()

  if (requestType !== 'payment' && requestType !== 'assistance') {
    return {
      status: 'error',
      message: 'Choose what you need help with first.'
    }
  }

  const cookieStore = await cookies()
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId, cafeSlug))?.value

  const result = await backend.tableSessions.createServiceRequest({
    cafeSlug: cafeSlug ?? undefined,
    tableId,
    currentSessionId,
    requestType,
    note
  })

  if (!result.ok) {
    return {
      status: 'error',
      message: result.message
    }
  }

  revalidateTableWorkflow(tableId, false, cafeSlug)

  return {
    status: 'success',
    message:
      requestType === 'payment'
        ? 'The staff has been called for payment.'
        : 'The staff has been notified that you need assistance.'
  }
}
