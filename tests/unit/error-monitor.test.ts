import { describe, expect, test, vi } from 'vitest'

import {
  createErrorMonitor,
  sanitizeError
} from '../../service/src/infra/monitoring/error-monitor.js'

const context = {
  connectionType: 'http' as const,
  elapsedMs: 10,
  method: 'GET',
  path: '/admin/orders',
  requestId: 'req-1',
  route: '/admin/orders',
  statusCode: 500,
  workflow: '/admin/orders'
}

describe('error monitor', () => {
  test('sanitizes error objects without throwing', () => {
    const error = sanitizeError(new Error('boom'))

    expect(error).toEqual(
      expect.objectContaining({
        message: 'boom',
        name: 'Error'
      })
    )
  })

  test('does not post when no webhook is configured', () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)

    createErrorMonitor().captureBackendError(new Error('boom'), context)

    expect(fetchSpy).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  test('posts backend error events to the configured webhook', () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchSpy)

    createErrorMonitor('https://monitoring.example.test/events').captureBackendError(
      new Error('boom'),
      context
    )

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://monitoring.example.test/events',
      expect.objectContaining({
        method: 'POST'
      })
    )
    vi.unstubAllGlobals()
  })
})
