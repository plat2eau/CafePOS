import type { AdminMenuItem, AdminOrder } from '@/lib/admin-data'
import type { Portion } from './types'

export const orderStatuses: AdminOrder['status'][] = ['placed', 'preparing', 'served', 'cancelled']

export function buildQuantityKey(itemId: string, portion?: Portion | null) {
  return portion ? `${itemId}::${portion}` : itemId
}

export function isPortionEnabled(item: Pick<AdminMenuItem, 'half_price_cents' | 'full_price_cents'>) {
  return (item.half_price_cents ?? 0) > 0 && (item.full_price_cents ?? 0) > 0
}

export function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

export function isBillableOrder(order: Pick<AdminOrder, 'status'>) {
  return order.status !== 'cancelled'
}

export function parsePriceToCents(value: string) {
  const normalized = value.trim().replace(/,/g, '')
  if (!normalized) return null

  const numberValue = Number.parseFloat(normalized)
  if (!Number.isFinite(numberValue) || numberValue < 0) return null

  return Math.round(numberValue * 100)
}

export function normalizePhone(value: string) {
  return value.replace(/\D/g, '')
}

export function createLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `custom-${Math.random().toString(16).slice(2)}-${Date.now()}`
}

export function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short'
  }).format(new Date(value))
}

export function formatOrderIdentity(name: string, phone: string | null) {
  return phone?.trim() ? `${name} (${phone})` : name
}

