import { tableQrMappingRequestSchema } from '@cafepos/backend-contract'

export function parseQrMappingToken(input: string): string | null {
  let value = input.trim()
  if (value.startsWith('/q/') || /^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value, 'https://qr.local')
      const match = /^\/q\/([^/]+)\/?$/.exec(url.pathname)
      if (!match) return null
      value = match[1]
    } catch { return null }
  }
  const result = tableQrMappingRequestSchema.safeParse({ token: value })
  return result.success ? result.data.token : null
}
