import { NextResponse } from 'next/server'
import { clearGuestTableSessionCookies } from '@/features/table-actions/session-logout'

type RouteContext = {
  params: Promise<{
    tableId: string
  }>
}

export async function POST(_request: Request, context: RouteContext) {
  const { tableId } = await context.params

  await clearGuestTableSessionCookies(tableId)

  return NextResponse.json({ ok: true })
}
