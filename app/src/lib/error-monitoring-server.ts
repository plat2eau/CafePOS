import type { ClientMonitoringEvent } from './error-monitoring'
import { loadNewRelicAgent } from './newrelic-server'

function toError(event: ClientMonitoringEvent): Error {
  const error = new Error(event.error?.message ?? 'Frontend API call failed')

  error.name = event.error?.name ?? 'CafePOSFrontendError'
  error.stack = event.error?.stack

  return error
}

async function sendNewRelicFrontendEvent(event: ClientMonitoringEvent): Promise<void> {
  if (!process.env.NEW_RELIC_LICENSE_KEY) {
    return
  }

  const newrelic = await loadNewRelicAgent()
  const attributes = {
    route: event.route,
    source: event.source,
    requestMethod: event.request?.method,
    requestPath: event.request?.path,
    requestStatus: event.request?.status
  }

  newrelic.noticeError(toError(event), attributes)
  newrelic.recordCustomEvent('CafePOSFrontendMonitoringEvent', attributes)
}

export async function sendFrontendMonitoringEvent(event: ClientMonitoringEvent): Promise<void> {
  await sendNewRelicFrontendEvent(event).catch(() => undefined)

  const webhookUrl = process.env.ERROR_MONITORING_WEBHOOK_URL

  if (!webhookUrl) {
    return
  }

  await fetch(webhookUrl, {
    body: JSON.stringify({
      ...event,
      source: event.source
    }),
    headers: {
      'content-type': 'application/json'
    },
    method: 'POST'
  }).catch(() => undefined)
}
