'use client'

import { useEffect, useRef } from 'react'
import type { LiveEvent } from '@cafepos/backend-contract'
import { apiFetch } from '@/lib/api-client'

type LiveTicketResponse = {
  ok: true
  expiresAt: string
  url: string
}

type UseLiveSocketOptions = {
  active?: boolean
  onEvent: (event: LiveEvent) => void
  onUnauthorized?: () => void
  ticketPath: string
}

const reconnectDelaysMs = [500, 1000, 2000, 5000, 10000]

export function useLiveSocket({
  active = true,
  onEvent,
  onUnauthorized,
  ticketPath
}: UseLiveSocketOptions) {
  const onEventRef = useRef(onEvent)
  const onUnauthorizedRef = useRef(onUnauthorized)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized
  }, [onUnauthorized])

  useEffect(() => {
    if (!active) {
      return
    }

    let cancelled = false
    let reconnectAttempt = 0
    let reconnectTimeoutId: number | null = null
    let socket: WebSocket | null = null

    function clearReconnectTimeout() {
      if (reconnectTimeoutId !== null) {
        window.clearTimeout(reconnectTimeoutId)
        reconnectTimeoutId = null
      }
    }

    function scheduleReconnect() {
      if (cancelled || document.visibilityState !== 'visible') {
        return
      }

      clearReconnectTimeout()
      const delay = reconnectDelaysMs[Math.min(reconnectAttempt, reconnectDelaysMs.length - 1)]
      reconnectAttempt += 1
      reconnectTimeoutId = window.setTimeout(() => {
        void connect()
      }, delay)
    }

    async function connect() {
      if (cancelled || document.visibilityState !== 'visible') {
        return
      }

      clearReconnectTimeout()
      socket?.close()

      const ticket = await apiFetch<LiveTicketResponse>(
        ticketPath,
        {
          method: 'POST',
          cache: 'no-store'
        },
        'Could not start live updates.'
      )

      if (cancelled) {
        return
      }

      if (!ticket.ok) {
        if (ticket.status === 401) {
          onUnauthorizedRef.current?.()
          return
        }

        scheduleReconnect()
        return
      }

      socket = new WebSocket(ticket.data.url)

      socket.addEventListener('open', () => {
        reconnectAttempt = 0
      })

      socket.addEventListener('message', (event) => {
        if (typeof event.data !== 'string') {
          return
        }

        try {
          onEventRef.current(JSON.parse(event.data) as LiveEvent)
        } catch {
          // Ignore malformed live messages and keep the connection open.
        }
      })

      socket.addEventListener('close', (event) => {
        if (cancelled) {
          return
        }

        if (event.code === 1008) {
          onUnauthorizedRef.current?.()
          return
        }

        scheduleReconnect()
      })

      socket.addEventListener('error', () => {
        socket?.close()
      })
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        if (!socket || socket.readyState === WebSocket.CLOSED || socket.readyState === WebSocket.CLOSING) {
          void connect()
        }
      } else {
        clearReconnectTimeout()
        socket?.close()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    void connect()

    return () => {
      cancelled = true
      clearReconnectTimeout()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      socket?.close()
    }
  }, [active, ticketPath])
}

