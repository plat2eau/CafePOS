import { NextResponse } from 'next/server'
import { BackendHttpError } from '@/lib/backend/http/client'
import { sendFrontendMonitoringEvent } from '@/lib/error-monitoring-server'

type ErrorCause = {
  message?: string
  code?: string
  details?: string
  hint?: string
  status?: number
}

export type ApiErrorBody = {
  ok: false
  message: string
  code: string
}

export function logApiError(context: string, cause?: unknown) {
  if (!cause) {
    console.error(`[${context}]`, {
      message: 'No error object was provided.'
    })
    return
  }

  const error = cause as ErrorCause
  console.error(`[${context}]`, {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
    status: error.status
  })

  void sendFrontendMonitoringEvent({
    error: {
      message: error.message ?? 'Unknown API error'
    },
    request: {
      method: 'SERVER',
      path: context,
      status: error.status ?? null
    },
    route: context,
    source: 'frontend_api'
  })
}

export function apiError(
  message: string,
  status: number,
  options: {
    code?: string
    context?: string
    cause?: unknown
  } = {}
) {
  if (options.context || options.cause) {
    logApiError(options.context ?? options.code ?? 'api-error', options.cause)
  }

  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      message,
      code: options.code ?? 'request_failed'
    },
    { status }
  )
}

export function unauthorizedApiError() {
  return apiError('Unauthorized.', 401, { code: 'unauthorized' })
}

export function backendApiError(
  error: unknown,
  fallback: {
    message: string
    code: string
    context: string
  }
) {
  if (error instanceof BackendHttpError) {
    if (error.status < 500) {
      return apiError(error.message, error.status, {
        code: error.code
      })
    }

    return apiError(error.message, error.status, {
      code: error.code,
      context: fallback.context,
      cause: error
    })
  }

  return apiError(fallback.message, 500, {
    code: fallback.code,
    context: fallback.context,
    cause: error
  })
}
