import { NextResponse } from 'next/server'
import { createReceiptToken } from '@/lib/receipt-print-server'
import { buildReceiptPayloadForOrders } from '@/lib/receipt-print'
import { backend } from '@/lib/backend'
import { apiError, unauthorizedApiError } from '@/lib/api-errors'
import { getAdminAuthContext } from '@/lib/admin-auth'

type RouteContext = {
  params: Promise<{
    outCheckId: string
  }>
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  if (!auth.activeCafe) {
    return apiError('Active cafe selection is required.', 400, { code: 'active_cafe_required' })
  }

  const { outCheckId } = await context.params
  const [receiptResult, settings] = await Promise.all([
    backend.outChecks.getReceipt({ outCheckId }),
    backend.cafeSettings.getSettings()
  ])

  if (!receiptResult.ok) {
    return NextResponse.json({ message: receiptResult.message }, { status: receiptResult.status })
  }

  const receiptPayload = buildReceiptPayloadForOrders({
    guestName: receiptResult.guestName,
    orders: receiptResult.orders,
    receiptSettings: settings
  })

  const token = createReceiptToken(receiptPayload, { cafeId: auth.activeCafe.id })
  const receiptUrl = new URL('/print/receipt', request.url)
  receiptUrl.searchParams.set('token', token)

  return NextResponse.json({
    ok: true,
    receiptUrl: receiptUrl.toString()
  })
}
