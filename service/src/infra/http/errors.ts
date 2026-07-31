import type { ServiceErrorCode, ServiceErrorResponse } from '@cafepos/backend-contract'
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

import type { ErrorMonitor } from '../monitoring/error-monitor.js'
import { buildRequestCompletionLog } from './request-log-context.js'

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

export function registerErrorHandler(
  app: FastifyInstance,
  options: { errorMonitor?: ErrorMonitor } = {}
): void {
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
        const context = buildRequestCompletionLog(request, reply, { statusCode })

        request.log.error(
          { error, ...context },
          'Unhandled service error'
        )
        options.errorMonitor?.captureBackendError(error, context)
      }

      void reply.status(statusCode).send(response)
    }
  )
}
