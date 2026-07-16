import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

type ErrorResponse = {
  error: {
    code: string
    message: string
    requestId: string
  }
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler(
    (error: FastifyError, request: FastifyRequest, reply: FastifyReply): void => {
      const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500
      const response: ErrorResponse = {
        error: {
          code: statusCode === 500 ? 'internal_server_error' : 'request_error',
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
