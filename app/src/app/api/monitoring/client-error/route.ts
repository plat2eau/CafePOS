import { NextResponse } from 'next/server'

import { sendFrontendMonitoringEvent } from '@/lib/error-monitoring-server'

const allowedSources = new Set(['frontend_api', 'frontend_runtime'])

export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as { source?: string } | null

  if (!payload || !allowedSources.has(payload.source ?? '')) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  await sendFrontendMonitoringEvent(payload as Parameters<typeof sendFrontendMonitoringEvent>[0])

  return NextResponse.json({ ok: true })
}
