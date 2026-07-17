import type { ServiceErrorCode, ServiceErrorResponse } from '@cafepos/backend-contract'
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

function getErrorCode(statusCode: number): ServiceErrorCode {
  if (statusCode === 400) {
    return 'bad_request'
  }

  if (statusCode === 401) {
    return 'unauthorized'
  }

  if (statusCode === 403) {
    return 'forbidden'
  }

  if (statusCode === 404) {
    return 'not_found'
  }

  if (statusCode === 409) {
    return 'conflict'
  }

  if (statusCode === 503) {
    return 'service_unavailable'
  }

  return statusCode === 500 ? 'internal_server_error' : 'request_error'
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler(
    (error: FastifyError, request: FastifyRequest, reply: FastifyReply): void => {
      const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500
      const response: ServiceErrorResponse = {
        error: {
          code: getErrorCode(statusCode),
          message: statusCode === 500 ? 'Internal server error' : error.message,
          requestId: request.id
        }
      }

      if (statusCode === 500) {
        request.log.error({ error }, 'Unhandled service error')
      }

      void reply.status(statusCode).send(response)
    }
  )
}
