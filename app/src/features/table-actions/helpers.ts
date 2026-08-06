import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieOptions,
  serializeTableOrderIdentityCookie,
  type TableOrderIdentity
} from '@/lib/table-session'

export function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

export function normalizePin(value: string) {
  return value.replace(/\D/g, '').slice(0, 4)
}

export function generateSessionPin() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

export function getValidatedOrderIdentity(name: string, phone: string): TableOrderIdentity | null {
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

export async function setTableOrderIdentityCookie(
  tableId: string,
  identity: TableOrderIdentity,
  cafeSlug?: string | null
) {
  const cookieStore = await cookies()
  cookieStore.set(
    getTableOrderIdentityCookieName(tableId, cafeSlug),
    serializeTableOrderIdentityCookie(identity),
    getTableSessionCookieOptions()
  )
}

export function normalizeOrderItems(rawValue: string) {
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

export function revalidateTableWorkflow(
  tableId: string,
  includeOrders = true,
  cafeSlug?: string | null
) {
  const tablePath = cafeSlug ? `/c/${cafeSlug}/table/${tableId}` : `/table/${tableId}`

  revalidatePath(tablePath)

  if (includeOrders) {
    revalidatePath(`${tablePath}/orders`)
  }

  revalidatePath('/admin/sessions')
  revalidatePath(`/admin/sessions/${tableId}`)
}
