export function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

export function centsToInput(priceCents: number) {
  return (priceCents / 100).toFixed(2)
}

export function parsePriceToCents(value: string) {
  const normalized = value.trim().replace(/,/g, '')
  if (!normalized) return null

  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed <= 0) return null

  return Math.round(parsed * 100)
}

export function formatDateTime(value: string | null) {
  if (!value) return 'No payment yet'

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value))
}
