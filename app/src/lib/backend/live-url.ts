import 'server-only'

export function buildBackendWebSocketUrl(path: string, ticket: string) {
  const serviceUrl = process.env.BACKEND_SERVICE_URL

  if (!serviceUrl) {
    throw new Error('Missing environment variable: BACKEND_SERVICE_URL')
  }

  const url = new URL(path, serviceUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('ticket', ticket)

  return url.toString()
}

