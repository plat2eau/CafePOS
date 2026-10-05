'use server'

import { cookies } from 'next/headers'
import { tableQrMappingsResponseSchema } from '@cafepos/backend-contract'
import { requireAdminAuth, accessTokenCookieName } from '@/lib/admin-auth'
import { createBackendHttpClient, BackendHttpError } from '@/lib/backend/http/client'
import { parseQrMappingToken } from './qr-mapping-helpers'

export async function loadQrMappings(tableId: string, input?: string, operation: 'attach' | 'delete' = 'attach') {
  const auth = await requireAdminAuth()
  if (!auth.activeCafe || auth.activeCafe.role === 'staff') return { ok: false as const, message: 'Only owners and admins can manage QR mappings.' }
  const token = input === undefined ? undefined : parseQrMappingToken(input)
  if (token === null) return { ok: false as const, message: 'Enter a valid UUID or /q/<UUID> link.' }
  const accessToken = (await cookies()).get(accessTokenCookieName)?.value
  if (!accessToken) return { ok: false as const, message: 'Please sign in again.' }
  try {
    return await createBackendHttpClient().request(`/admin/tables/${encodeURIComponent(tableId)}/qr-mappings${operation === 'delete' && token ? `/${encodeURIComponent(token)}` : ''}`, {
      accessToken, cafeId: auth.activeCafe.id, cache: 'no-store', schema: tableQrMappingsResponseSchema,
      method: operation === 'delete' ? 'DELETE' : token ? 'POST' : 'GET', body: token && operation === 'attach' ? { token } : undefined
    })
  } catch (error) {
    if (error instanceof BackendHttpError) return { ok: false as const, message: error.message }
    return { ok: false as const, message: 'Could not update QR mappings. Try again.' }
  }
}
