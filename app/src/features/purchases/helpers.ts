import type { AdminVendor } from '@/lib/admin-data'
import type { PurchaseUnit } from '@/lib/purchase-options'
import type { PurchaseDraft, PurchaseLineDraft } from './types'

export function createLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `purchase-${Math.random().toString(16).slice(2)}-${Date.now()}`
}

export function todayDateKey() {
  return new Date().toISOString().slice(0, 10)
}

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
  if (!normalized) return 0

  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) return null

  return Math.round(parsed * 100)
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(`${value}T00:00:00+05:30`))
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(value))
}

export function formatStatus(value: string) {
  return value.replace(/_/g, ' ')
}

export function createBlankLine(defaultUnit: PurchaseUnit = 'pcs'): PurchaseLineDraft {
  return {
    localId: createLocalId(),
    purchaseItemId: '',
    quantity: '1',
    unit: defaultUnit,
    unitPrice: '',
    totalPrice: ''
  }
}

export function getLineQuantity(value: string) {
  const quantity = Number(value)
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null
}

export function getLineTotalCents(line: PurchaseLineDraft) {
  return parsePriceToCents(line.totalPrice)
}

export function getLineUnitPriceCents(line: PurchaseLineDraft) {
  const quantity = getLineQuantity(line.quantity)
  const totalCents = getLineTotalCents(line)
  if (!quantity || totalCents === null) return null
  return Math.round(totalCents / quantity)
}

export function getLineUnitPriceLabel(line: PurchaseLineDraft) {
  const unitPriceCents = getLineUnitPriceCents(line)
  return unitPriceCents === null ? 'Set quantity and total' : toPrice(unitPriceCents)
}

export function createDraft(vendors: AdminVendor[]): PurchaseDraft {
  return {
    editingPurchaseId: null,
    vendorId: vendors.find((vendor) => vendor.is_active)?.id ?? '',
    purchaseDate: todayDateKey(),
    invoiceNumber: '',
    paymentStatus: 'unpaid',
    paymentMethod: '',
    notes: '',
    tax: '',
    discount: '',
    lines: [createBlankLine()]
  }
}

