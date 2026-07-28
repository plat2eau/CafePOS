import { NextResponse } from 'next/server'
import { clearGuestTableSessionCookies } from '@/features/table-actions/session-logout'

type RouteContext = {
  params: Promise<{
    cafeSlug: string
    tableId: string
  }>
}

export async function POST(_request: Request, context: RouteContext) {
  const { cafeSlug, tableId } = await context.params

  await clearGuestTableSessionCookies(tableId, cafeSlug)

  return NextResponse.json({ ok: true })
}
