'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { backend } from '@/lib/backend'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieOptions,
  getTableSessionCookieName,
  parseTableOrderIdentityCookie,
  serializeTableOrderIdentityCookie,
  type TableOrderIdentity
} from '@/lib/table-session'

export type GuestSessionActionState = {
  status: 'idle' | 'success' | 'error'
  message?: string
}

export type PlaceOrderActionState = {
  status: 'idle' | 'success' | 'error'
  message?: string
}

export type ServiceRequestActionState = {
  status: 'idle' | 'success' | 'error'
  message?: string
}

function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

function normalizePin(value: string) {
  return value.replace(/\D/g, '').slice(0, 4)
}

function generateSessionPin() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

function getValidatedOrderIdentity(name: string, phone: string): TableOrderIdentity | null {
  const normalizedName = name.trim()
  const normalizedPhone = normalizePhone(phone)

  if (!normalizedName || !/^\d{10}$/.test(normalizedPhone)) {
    return null
  }

  return {
    name: normalizedName,
    phone: normalizedPhone
  }
}

async function setTableOrderIdentityCookie(tableId: string, identity: TableOrderIdentity) {
  const cookieStore = await cookies()
  cookieStore.set(
    getTableOrderIdentityCookieName(tableId),
    serializeTableOrderIdentityCookie(identity),
    getTableSessionCookieOptions()
  )
}

function normalizeOrderItems(rawValue: string) {
  try {
    const parsed = JSON.parse(rawValue) as Array<{
      itemId?: string
      quantity?: number
      portion?: string
    }>

    return parsed
      .map((entry) => ({
        itemId: String(entry.itemId ?? '').trim(),
        quantity: Number(entry.quantity ?? 0),
        portion:
          entry.portion === 'half' || entry.portion === 'full'
            ? (entry.portion as 'half' | 'full')
            : null
      }))
      .filter((entry) => entry.itemId && Number.isInteger(entry.quantity) && entry.quantity > 0)
  } catch {
    return []
  }
}

export async function createOrRefreshTableSession(
  tableId: string,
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
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId))?.value

  const result = await backend.tableSessions.createOrRefreshSession({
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
    getTableSessionCookieName(tableId),
    result.sessionId,
    getTableSessionCookieOptions()
  )
  await setTableOrderIdentityCookie(tableId, orderIdentity)

  revalidatePath(`/table/${tableId}`)
  revalidatePath(`/table/${tableId}/orders`)
  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)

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
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId))?.value
  const storedIdentity = parseTableOrderIdentityCookie(
    cookieStore.get(getTableOrderIdentityCookieName(tableId))?.value
  )

  const result = await backend.orders.placeTableOrder({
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
    await setTableOrderIdentityCookie(tableId, result.orderIdentity)
  }

  revalidatePath(`/table/${tableId}`)
  revalidatePath(`/table/${tableId}/orders`)
  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)

  return {
    status: 'success',
    message: 'Order placed successfully.'
  }
}

export async function createServiceRequestForTable(
  tableId: string,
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
  const currentSessionId = cookieStore.get(getTableSessionCookieName(tableId))?.value

  const result = await backend.tableSessions.createServiceRequest({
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

  revalidatePath(`/table/${tableId}`)
  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)

  return {
    status: 'success',
    message:
      requestType === 'payment'
        ? 'The staff has been called for payment.'
        : 'The staff has been notified that you need assistance.'
  }
}
