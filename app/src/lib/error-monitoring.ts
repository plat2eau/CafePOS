export type ClientMonitoringEvent = {
  error?: {
    message: string
    name?: string
    stack?: string
  }
  request?: {
    method: string
    path: string
    status: number | null
  }
  route: string
  source: 'frontend_api' | 'frontend_runtime'
}

const MAX_TEXT_LENGTH = 2_000
const MAX_EVENTS_PER_MINUTE = 10
const DEDUPE_WINDOW_MS = 5_000

const recentEventKeys = new Map<string, number>()
let eventWindowStartedAt = 0
let eventWindowCount = 0

function truncate(value: string | undefined): string | undefined {
  return value && value.length > MAX_TEXT_LENGTH ? `${value.slice(0, MAX_TEXT_LENGTH)}...` : value
}

function getRoute(): string {
  return typeof window === 'undefined' ? 'server' : window.location.pathname
}

function errorPayload(error: unknown): ClientMonitoringEvent['error'] {
  if (error instanceof Error) {
    return {
      message: truncate(error.message) ?? 'Unknown error',
      name: truncate(error.name),
      stack: truncate(error.stack)
    }
  }

  return {
    message: truncate(String(error)) ?? 'Unknown error'
  }
}

function requestPath(input: RequestInfo | URL): string {
  if (input instanceof URL) {
    return input.pathname
  }

  if (typeof Request !== 'undefined' && input instanceof Request) {
    return new URL(input.url).pathname
  }

  if (typeof input !== 'string') {
    return ''
  }

  try {
    return new URL(input, window.location.origin).pathname
  } catch {
    return input.split('?')[0] ?? ''
  }
}

export function postClientMonitoringEvent(event: ClientMonitoringEvent): void {
  if (typeof window === 'undefined') {
    return
  }

  if (event.request?.path === '/api/monitoring/client-error') {
    return
  }

  const now = Date.now()
  const eventKey = JSON.stringify({
    error: event.error?.message,
    name: event.error?.name,
    request: event.request,
    route: event.route,
    source: event.source
  })
  const lastSeenAt = recentEventKeys.get(eventKey)

  if (lastSeenAt && now - lastSeenAt < DEDUPE_WINDOW_MS) {
    return
  }

  recentEventKeys.set(eventKey, now)

  for (const [key, seenAt] of recentEventKeys) {
    if (now - seenAt > DEDUPE_WINDOW_MS) {
      recentEventKeys.delete(key)
    }
  }

  if (now - eventWindowStartedAt >= 60_000) {
    eventWindowStartedAt = now
    eventWindowCount = 0
  }

  eventWindowCount += 1

  if (eventWindowCount > MAX_EVENTS_PER_MINUTE) {
    return
  }

  const payload = JSON.stringify(event)

  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/monitoring/client-error', new Blob([payload], { type: 'application/json' }))
    return
  }

  void fetch('/api/monitoring/client-error', {
    body: payload,
    headers: {
      'content-type': 'application/json'
    },
    keepalive: true,
    method: 'POST'
  }).catch(() => undefined)
}

export function captureClientError(error: unknown): void {
  postClientMonitoringEvent({
    error: errorPayload(error),
    route: getRoute(),
    source: 'frontend_runtime'
  })
}

export function captureFailedApiCall(input: RequestInfo | URL, init: RequestInit, status: number | null): void {
  postClientMonitoringEvent({
    request: {
      method: (init.method ?? 'GET').toUpperCase(),
      path: requestPath(input),
      status
    },
    route: getRoute(),
    source: 'frontend_api'
  })
}
