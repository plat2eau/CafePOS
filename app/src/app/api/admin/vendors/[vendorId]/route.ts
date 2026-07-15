import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type VendorRouteContext = {
  params: Promise<{
    vendorId: string
  }>
}

export async function PATCH(request: Request, context: VendorRouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { vendorId } = await context.params
  const body = (await request.json().catch(() => null)) as
    | {
        isActive?: boolean
      }
    | null

  if (typeof body?.isActive !== 'boolean') {
    return apiError('Choose whether this vendor is active.', 400, { code: 'vendor_active_required' })
  }

  const result = await backend.purchases.updateVendorStatus({
    vendorId,
    isActive: body.isActive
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
    message: result.vendor.is_active ? 'Vendor reactivated.' : 'Vendor deactivated.'
  })
}
