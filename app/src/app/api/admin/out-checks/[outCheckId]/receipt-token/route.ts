import { NextResponse } from 'next/server'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { createReceiptToken } from '@/lib/receipt-print-server'
import { buildReceiptPayloadForOrders } from '@/lib/receipt-print'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    outCheckId: string
  }>
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 })
  }

  const { outCheckId } = await context.params
  const receiptResult = await backend.outChecks.getReceipt({ outCheckId })

  if (!receiptResult.ok) {
    return NextResponse.json({ message: receiptResult.message }, { status: receiptResult.status })
  }

  const receiptPayload = buildReceiptPayloadForOrders({
    guestName: receiptResult.guestName,
    orders: receiptResult.orders
  })
  const token = createReceiptToken(receiptPayload)
  const receiptUrl = new URL('/print/receipt', request.url)
  receiptUrl.searchParams.set('token', token)

  return NextResponse.json({
    ok: true,
    receiptUrl: receiptUrl.toString()
  })
}
