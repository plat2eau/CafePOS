'use client'

import { useEffect, useRef } from 'react'
import type { LiveEvent } from '@cafepos/backend-contract'
import { apiFetch } from '@/lib/api-client'

type LiveTicketResponse = {
  ok: true
  expiresAt: string
  url: string
}

type LiveSubscriber = {
  onEvent: (event: LiveEvent) => void
  onUnauthorized?: () => void
}

type LiveConnection = {
  connectRequest: Promise<void> | null
  reconnectAttempt: number
  reconnectTimeoutId: number | null
  socket: WebSocket | null
  subscribers: Set<LiveSubscriber>
  ticketPath: string
  ticketRequest: Promise<string | null> | null
}

type UseLiveSocketOptions = {
  active?: boolean
  onEvent: (event: LiveEvent) => void
  onUnauthorized?: () => void
  ticketPath: string
}

type LiveClientState = {
  connections: Map<string, LiveConnection>
  visibilityListenerRegistered: boolean
}

const adminLiveEventName = 'cafepos:admin-live-event'
const reconnectDelaysMs = [500, 1000, 2000, 5000, 10000]
const liveClientGlobal = globalThis as typeof globalThis & {
  __cafeposLiveClient?: LiveClientState
}
const liveClientState =
  liveClientGlobal.__cafeposLiveClient ??
  {
    connections: new Map<string, LiveConnection>(),
    visibilityListenerRegistered: false
  }
liveClientGlobal.__cafeposLiveClient = liveClientState
const liveConnections = liveClientState.connections

export function getAdminLiveTicketPath() {
  return '/api/live/admin-ticket'
}

export function getTableLiveTicketPath(tableId: string) {
  return `/api/live/tables/${encodeURIComponent(tableId)}/ticket`
}

export function dispatchAdminLiveEvent(event: LiveEvent) {
  window.dispatchEvent(
    new CustomEvent<LiveEvent>(adminLiveEventName, {
      detail: event
    })
  )
}

export function useAdminLiveEvent(onEvent: (event: LiveEvent) => void) {
  const onEventRef = useRef(onEvent)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  useEffect(() => {
    function handleEvent(event: Event) {
      onEventRef.current((event as CustomEvent<LiveEvent>).detail)
    }

    window.addEventListener(adminLiveEventName, handleEvent)

    return () => {
      window.removeEventListener(adminLiveEventName, handleEvent)
    }
  }, [])
}

function getConnection(ticketPath: string) {
  const existing = liveConnections.get(ticketPath)

  if (existing) {
    return existing
  }

  const connection: LiveConnection = {
    connectRequest: null,
    reconnectAttempt: 0,
    reconnectTimeoutId: null,
    socket: null,
    subscribers: new Set(),
    ticketPath,
    ticketRequest: null
  }
  liveConnections.set(ticketPath, connection)
  return connection
}

function clearReconnectTimeout(connection: LiveConnection) {
  if (connection.reconnectTimeoutId !== null) {
    window.clearTimeout(connection.reconnectTimeoutId)
    connection.reconnectTimeoutId = null
  }
}

function notifyUnauthorized(connection: LiveConnection) {
  for (const subscriber of connection.subscribers) {
    subscriber.onUnauthorized?.()
  }
}

function notifyEvent(connection: LiveConnection, event: LiveEvent) {
  for (const subscriber of connection.subscribers) {
    subscriber.onEvent(event)
  }
}

async function getLiveUrl(connection: LiveConnection) {
  if (!connection.ticketRequest) {
    connection.ticketRequest = apiFetch<LiveTicketResponse>(
      connection.ticketPath,
      {
        method: 'POST',
        cache: 'no-store'
      },
      'Could not start live updates.'
    )
      .then((result) => {
        if (!result.ok) {
          if (result.status === 401) {
            notifyUnauthorized(connection)
          }

          return null
        }

        return result.data.url
      })
      .finally(() => {
        connection.ticketRequest = null
      })
  }

  return connection.ticketRequest
}

function scheduleReconnect(connection: LiveConnection) {
  if (connection.subscribers.size === 0 || document.visibilityState !== 'visible') {
    return
  }

  clearReconnectTimeout(connection)
  const delay = reconnectDelaysMs[Math.min(connection.reconnectAttempt, reconnectDelaysMs.length - 1)]
  connection.reconnectAttempt += 1
  connection.reconnectTimeoutId = window.setTimeout(() => {
    void connect(connection)
  }, delay)
}

async function connect(connection: LiveConnection) {
  if (
    connection.subscribers.size === 0 ||
    document.visibilityState !== 'visible' ||
    connection.connectRequest ||
    connection.socket?.readyState === WebSocket.OPEN ||
    connection.socket?.readyState === WebSocket.CONNECTING
  ) {
    return
  }

  connection.connectRequest = openConnection(connection)
    .catch(() => {
      scheduleReconnect(connection)
    })
    .finally(() => {
      connection.connectRequest = null
    })

  await connection.connectRequest
}

async function openConnection(connection: LiveConnection) {
  clearReconnectTimeout(connection)
  const liveUrl = await getLiveUrl(connection)

  if (!liveUrl) {
    if (connection.subscribers.size > 0 && document.visibilityState === 'visible') {
      scheduleReconnect(connection)
    }
    return
  }

  if (connection.subscribers.size === 0 || document.visibilityState !== 'visible') {
    return
  }

  if (
    connection.socket?.readyState === WebSocket.OPEN ||
    connection.socket?.readyState === WebSocket.CONNECTING
  ) {
    return
  }

  const socket = new WebSocket(liveUrl)
  connection.socket = socket

  socket.addEventListener('open', () => {
    if (connection.socket !== socket) return
    connection.reconnectAttempt = 0
  })

  socket.addEventListener('message', (event) => {
    if (connection.socket !== socket || typeof event.data !== 'string') {
      return
    }

    try {
      notifyEvent(connection, JSON.parse(event.data) as LiveEvent)
    } catch {
      // Keep the socket open if a malformed message arrives.
    }
  })

  socket.addEventListener('close', (event) => {
    if (connection.socket !== socket) return
    connection.socket = null

    if (event.code === 1008) {
      notifyUnauthorized(connection)
      return
    }

    scheduleReconnect(connection)
  })

  socket.addEventListener('error', () => {
    if (connection.socket === socket) {
      socket.close()
    }
  })
}

function closeConnectionIfIdle(connection: LiveConnection) {
  if (connection.subscribers.size > 0) {
    return
  }

  clearReconnectTimeout(connection)
  connection.socket?.close()
  connection.socket = null
  liveConnections.delete(connection.ticketPath)
}

function handleVisibilityChange() {
  for (const connection of liveConnections.values()) {
    if (document.visibilityState === 'visible') {
      void connect(connection)
    } else {
      clearReconnectTimeout(connection)
      connection.socket?.close()
    }
  }
}

if (typeof document !== 'undefined' && !liveClientState.visibilityListenerRegistered) {
  document.addEventListener('visibilitychange', handleVisibilityChange)
  liveClientState.visibilityListenerRegistered = true
}

export function useLiveSocket({
  active = true,
  onEvent,
  onUnauthorized,
  ticketPath
}: UseLiveSocketOptions) {
  const subscriberRef = useRef<LiveSubscriber>({
    onEvent,
    onUnauthorized
  })

  useEffect(() => {
    subscriberRef.current.onEvent = onEvent
  }, [onEvent])

  useEffect(() => {
    subscriberRef.current.onUnauthorized = onUnauthorized
  }, [onUnauthorized])

  useEffect(() => {
    if (!active) {
      return
    }

    const connection = getConnection(ticketPath)
    const subscriber = subscriberRef.current
    connection.subscribers.add(subscriber)
    void connect(connection)

    return () => {
      connection.subscribers.delete(subscriber)
      closeConnectionIfIdle(connection)
    }
  }, [active, ticketPath])
}
