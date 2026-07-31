import type { RequestCompletionLog } from '../http/request-log-context.js'

export type ErrorMonitorEvent = {
  context: RequestCompletionLog
  error: {
    message: string
    name?: string
    stack?: string
  }
  source: 'backend'
}

export type ErrorMonitor = {
  captureBackendError(error: unknown, context: RequestCompletionLog): void
}

const MAX_TEXT_LENGTH = 2_000

function truncate(value: string | undefined): string | undefined {
  return value && value.length > MAX_TEXT_LENGTH ? `${value.slice(0, MAX_TEXT_LENGTH)}...` : value
}

export function sanitizeError(error: unknown): ErrorMonitorEvent['error'] {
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

export function createErrorMonitor(webhookUrl?: string): ErrorMonitor {
  return {
    captureBackendError(error, context) {
      if (!webhookUrl) {
        return
      }

      const event: ErrorMonitorEvent = {
        context,
        error: sanitizeError(error),
        source: 'backend'
      }

      void fetch(webhookUrl, {
        body: JSON.stringify(event),
        headers: {
          'content-type': 'application/json'
        },
        method: 'POST'
      }).catch(() => undefined)
    }
  }
}
