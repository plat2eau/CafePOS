import type { FastifyReply, FastifyRequest } from 'fastify'

declare module 'fastify' {
  interface FastifyRequest {
    observability: RequestLogContext
  }
}

export type RequestLogContext = {
  actorType?: 'admin' | 'guest'
  cafeId?: string
  userId?: string
  workflow?: string
}

export type RequestCompletionLog = RequestLogContext & {
  connectionType: 'http' | 'websocket'
  elapsedMs: number
  method: string
  path: string
  requestId: string
  route: string
  statusCode: number
}

export function setRequestLogContext(
  request: FastifyRequest,
  context: RequestLogContext
): void {
  request.observability = {
    ...request.observability,
    ...context
  }
}

export function buildRequestCompletionLog(
  request: FastifyRequest,
  reply: FastifyReply,
  options: { statusCode?: number } = {}
): RequestCompletionLog {
  const route = request.routeOptions.url ?? request.url

  return {
    ...request.observability,
    connectionType: request.headers.upgrade === 'websocket' ? 'websocket' : 'http',
    elapsedMs: Math.round(reply.elapsedTime),
    method: request.method,
    path: request.url,
    requestId: request.id,
    route,
    statusCode: options.statusCode ?? reply.statusCode,
    workflow: request.observability.workflow ?? route
  }
}
