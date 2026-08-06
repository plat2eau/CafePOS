import { cookies } from 'next/headers'
import {
  getTableOrderIdentityCookieName,
  getTableSessionCookieName
} from '@/lib/table-session'

export async function clearGuestTableSessionCookies(tableId: string, cafeSlug?: string | null) {
  const cookieStore = await cookies()

  cookieStore.delete(getTableSessionCookieName(tableId, cafeSlug))
  cookieStore.delete(getTableOrderIdentityCookieName(tableId, cafeSlug))
}
