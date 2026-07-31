import type { FastifyReply, FastifyRequest } from 'fastify'
import { describe, expect, test } from 'vitest'

import {
  buildRequestCompletionLog,
  setRequestLogContext
} from '../../service/src/infra/http/request-log-context.js'

function createRequest(input: Partial<FastifyRequest> = {}): FastifyRequest {
  return {
    headers: {},
    id: 'req-test-1',
    method: 'GET',
    observability: {},
    routeOptions: {
      url: '/admin/orders'
    },
    url: '/admin/orders?status=open',
    ...input
  } as FastifyRequest
}

function createReply(input: Partial<FastifyReply> = {}): FastifyReply {
  return {
    elapsedTime: 42.4,
    statusCode: 200,
    ...input
  } as FastifyReply
}

describe('request log context', () => {
  test('builds completion logs with request, route, cafe, user, and elapsed context', () => {
    const request = createRequest()

    setRequestLogContext(request, {
      actorType: 'admin',
      cafeId: 'cafe-1',
      userId: 'user-1'
    })

    expect(buildRequestCompletionLog(request, createReply())).toEqual({
      actorType: 'admin',
      cafeId: 'cafe-1',
      connectionType: 'http',
      elapsedMs: 42,
      method: 'GET',
      path: '/admin/orders?status=open',
      requestId: 'req-test-1',
      route: '/admin/orders',
      statusCode: 200,
      userId: 'user-1',
      workflow: '/admin/orders'
    })
  })

  test('uses an explicit workflow name and detects websocket requests', () => {
    const request = createRequest({
      headers: { upgrade: 'websocket' }
    })

    setRequestLogContext(request, {
      actorType: 'guest',
      cafeId: 'cafe-2',
      workflow: 'table_live_socket'
    })

    expect(buildRequestCompletionLog(request, createReply()).connectionType).toBe('websocket')
    expect(buildRequestCompletionLog(request, createReply()).workflow).toBe('table_live_socket')
  })

  test('can log a computed error status before the reply is sent', () => {
    const request = createRequest()
    const reply = createReply({ statusCode: 200 })

    expect(buildRequestCompletionLog(request, reply, { statusCode: 500 }).statusCode).toBe(500)
  })
})
