export const cafeReceiptHeader = {
  name: "Cheekoo's Cafe",
  address: 'Tanda, Kangra, HP',
  phone: '8629822304'
} as const

export type ReceiptSettings = {
  name?: string | null
  address?: string | null
  phone?: string | null
  receiptHeader?: string | null
  receiptFooter?: string | null
  taxPercentage?: number | null
  taxRegistrationLabel?: string | null
  taxRegistrationNumber?: string | null
  upiId?: string | null
}

type ReceiptSettingsPayload = {
  receiptSettings?: ReceiptSettings | null
}

function normalizeReceiptText(value: string | null | undefined) {
  const trimmed = value?.trim()

  return trimmed ? trimmed : null
}

function normalizeTaxPercentage(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

export function getReceiptDisplaySettings(payload: ReceiptSettingsPayload) {
  const settings = payload.receiptSettings ?? null

  return {
    name: normalizeReceiptText(settings?.name) ?? cafeReceiptHeader.name,
    address: normalizeReceiptText(settings?.address) ?? cafeReceiptHeader.address,
    phone: normalizeReceiptText(settings?.phone) ?? cafeReceiptHeader.phone,
    receiptHeader: normalizeReceiptText(settings?.receiptHeader),
    receiptFooter: normalizeReceiptText(settings?.receiptFooter),
    taxPercentage: normalizeTaxPercentage(settings?.taxPercentage),
    taxRegistrationLabel: normalizeReceiptText(settings?.taxRegistrationLabel),
    taxRegistrationNumber: normalizeReceiptText(settings?.taxRegistrationNumber),
    upiId: normalizeReceiptText(settings?.upiId)
  }
}

export const missingUpiIdMessage = 'UPI ID is not entered.'

export function getReceiptUpiId(payload: ReceiptSettingsPayload) {
  return getReceiptDisplaySettings(payload).upiId
}

export function hasReceiptUpiId(payload: ReceiptSettingsPayload) {
  return Boolean(getReceiptUpiId(payload))
}

export function getReceiptTaxRegistrationLine(payload: ReceiptSettingsPayload) {
  const settings = getReceiptDisplaySettings(payload)

  if (!settings.taxRegistrationNumber) {
    return null
  }

  return `${settings.taxRegistrationLabel ?? 'Tax ID'}: ${settings.taxRegistrationNumber}`
}
