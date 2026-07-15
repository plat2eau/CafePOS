import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

export async function POST(request: Request) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const body = (await request.json().catch(() => null)) as
    | {
        name?: string
        phone?: string
        address?: string
        notes?: string
      }
    | null

  const name = body?.name?.trim() ?? ''

  if (!name) {
    return apiError('Enter a vendor name.', 400, { code: 'vendor_name_required' })
  }

  const result = await backend.purchases.createVendor({
    name,
    phone: body?.phone?.trim() || null,
    address: body?.address?.trim() || null,
    notes: body?.notes?.trim() || null
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/purchases')

  return NextResponse.json({
    ok: true,
    vendor: result.vendor,
    message: 'Vendor added.'
  })
}
