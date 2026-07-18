import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { apiError } from '@/lib/api-errors'
import { backend } from '@/lib/backend'

type RouteContext = {
  params: Promise<{
    tabId: string
  }>
}

export async function POST(request: Request, context: RouteContext) {
  const { tabId } = await context.params
  const body = (await request.json().catch(() => null)) as { amountCents?: number } | null
  const amountCents = Number(body?.amountCents ?? 0)

  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    return apiError('Enter a valid payment amount.', 400, { code: 'tab_payment_amount_invalid' })
  }

  const result = await backend.tabs.addPayment({
    tabId,
    amountCents
  })

  if (!result.ok) {
    return apiError(result.message, result.status, {
      code: result.code,
      context: result.context,
      cause: result.cause
    })
  }

  revalidatePath('/admin/tabs')
  revalidatePath(`/admin/tabs/${tabId}`)

  return NextResponse.json({
    ok: true,
    payment: result.payment,
    message: 'Tab payment recorded.'
  })
}
