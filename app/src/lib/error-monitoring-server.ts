import type { ClientMonitoringEvent } from './error-monitoring'

export async function sendFrontendMonitoringEvent(event: ClientMonitoringEvent): Promise<void> {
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
