type TenantRateLimitInput = {
  cafeId: string
  userId?: string
}

const windowMs = 60_000
const maxRequestsPerWindow = 120
const buckets = new Map<string, { count: number; resetAt: number }>()

function bucketKey(input: TenantRateLimitInput): string {
  return `${input.cafeId}:${input.userId ?? 'guest'}`
}

export function assertTenantHttpRateLimit(input: TenantRateLimitInput): string | null {
  const now = Date.now()
  const key = bucketKey(input)
  const current = buckets.get(key)

  if (!current || current.resetAt <= now) {
    buckets.set(key, {
      count: 1,
      resetAt: now + windowMs
    })
    return null
  }

  current.count += 1

  return current.count > maxRequestsPerWindow
    ? 'Too many requests for this cafe. Please wait a moment and try again.'
    : null
}

export function clearTenantHttpRateLimitBuckets(): void {
  buckets.clear()
}
