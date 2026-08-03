import type { AdminOrder, AdminSession } from '@/lib/admin-data'
import { cafeReceiptHeader, getReceiptDisplaySettings, getReceiptUpiId, getReceiptTaxRegistrationLine, hasReceiptUpiId, missingUpiIdMessage, type ReceiptSettings } from '@/lib/receipt-settings'

export { cafeReceiptHeader, getReceiptDisplaySettings, getReceiptUpiId, getReceiptTaxRegistrationLine, hasReceiptUpiId, missingUpiIdMessage, type ReceiptSettings } from '@/lib/receipt-settings'

export type ReceiptPayloadItem = {
  name: string
  quantity: number
  lineTotalCents: number
}

export type ReceiptPayloadOrder = {
  id: string
  createdAt: string
  totalCents: number
  note: string | null
  items: ReceiptPayloadItem[]
}

export type ReceiptPayload = {
  generatedAt: string
  guestName: string
  orders: ReceiptPayloadOrder[]
  subtotalCents: number
  discountPercentage: number | null
  discountAmountCents: number | null
  serviceChargePercentage: number | null
  serviceChargeAmountCents: number | null
  taxPercentage: number | null
  taxAmountCents: number | null
  grandTotalCents: number
  receiptSettings?: ReceiptSettings | null
}

type BuildReceiptPayloadOptions = {
  activeSession: Pick<AdminSession, 'guest_name'> | null
  recentOrders: AdminOrder[]
  discountPercentage?: number | null
  discountAmountCents?: number | null
  receiptSettings?: ReceiptSettings | null
}

type BuildReceiptPayloadForOrdersOptions = {
  guestName: string
  orders: AdminOrder[]
  discountPercentage?: number | null
  discountAmountCents?: number | null
  receiptSettings?: ReceiptSettings | null
}

export function toReceiptPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

function toReceiptAmountColumn(priceCents: number) {
  return (priceCents / 100).toFixed(2)
}

function toReceiptItemRow(
  itemName: string,
  quantity: string,
  amount: string,
  itemNameColumnWidth: number,
  quantityColumnWidth: number,
  amountColumnWidth: number
) {
  const truncatedName =
    itemName.length > itemNameColumnWidth
      ? `${itemName.slice(0, itemNameColumnWidth - 1).trimEnd()}.`
      : itemName

  return `${truncatedName.padEnd(itemNameColumnWidth)} ${quantity.padStart(quantityColumnWidth)} ${amount.padStart(amountColumnWidth)}`
}

export function formatReceiptTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short'
  }).format(new Date(value))
}

type BuildReceiptQrValueOptions = {
  includeAmount?: boolean
}

export function buildReceiptQrValue(payload: ReceiptPayload, options: BuildReceiptQrValueOptions = {}) {
  const settings = getReceiptDisplaySettings(payload)
  const upiId = getReceiptUpiId(payload)

  if (!upiId) {
    return null
  }

  const params = new URLSearchParams({
    pa: upiId,
    pn: settings.name,
    cu: 'INR',
    tn: `${settings.name} Bill`
  })

  if (options.includeAmount !== false) {
    params.set('am', (payload.grandTotalCents / 100).toFixed(2))
  }

  return `upi://pay?${params.toString()}`
}

export function buildReceiptPayload({
  activeSession,
  recentOrders,
  discountPercentage,
  discountAmountCents,
  receiptSettings
}: BuildReceiptPayloadOptions): ReceiptPayload | null {
  if (!activeSession) {
    return null
  }

  return buildReceiptPayloadForOrders({
    guestName: activeSession.guest_name,
    orders: recentOrders,
    discountPercentage,
    discountAmountCents,
    receiptSettings
  })
}

export function buildReceiptPayloadForOrders({
  guestName,
  orders,
  discountPercentage,
  discountAmountCents,
  receiptSettings
}: BuildReceiptPayloadForOrdersOptions): ReceiptPayload {
  const normalizedGuestName = guestName.trim() || 'Guest'

  const orderedOrders = orders
    .filter((order) => order.status !== 'cancelled')
    .sort((left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime())

  const subtotalCents = orderedOrders.reduce((sum, order) => sum + order.total_cents, 0)
  const normalizedDiscountPercentage =
    typeof discountPercentage === 'number' && Number.isFinite(discountPercentage) && discountPercentage > 0
      ? Math.min(discountPercentage, 100)
      : null
  const normalizedDiscountAmountCents =
    typeof discountAmountCents === 'number' && Number.isFinite(discountAmountCents) && discountAmountCents > 0
      ? Math.min(Math.round(discountAmountCents), subtotalCents)
      : null
  const resolvedDiscountAmountCents = normalizedDiscountPercentage
    ? Math.round((subtotalCents * normalizedDiscountPercentage) / 100)
    : normalizedDiscountAmountCents
  const taxableAmountCents = subtotalCents - (resolvedDiscountAmountCents ?? 0)
  const receiptDisplaySettings = getReceiptDisplaySettings({ receiptSettings })
  const normalizedServiceChargePercentage = receiptDisplaySettings.serviceChargePercentage
  const serviceChargeAmountCents = normalizedServiceChargePercentage
    ? Math.round((taxableAmountCents * normalizedServiceChargePercentage) / 100)
    : null
  const normalizedTaxPercentage = receiptDisplaySettings.taxPercentage
  const taxableWithServiceChargeCents = taxableAmountCents + (serviceChargeAmountCents ?? 0)
  const taxAmountCents = normalizedTaxPercentage
    ? Math.round((taxableWithServiceChargeCents * normalizedTaxPercentage) / 100)
    : null

  return {
    generatedAt: new Date().toISOString(),
    guestName: normalizedGuestName,
    orders: orderedOrders.map((order: AdminOrder) => ({
      id: order.id,
      createdAt: order.created_at,
      totalCents: order.total_cents,
      note: order.note,
      items: [
        ...order.items.filter((item) => Boolean(item.menu_item_id)),
        ...order.items.filter((item) => !item.menu_item_id)
      ].map((item) => ({
        name: item.item_name,
        quantity: item.quantity,
        lineTotalCents: item.line_total_cents
      }))
    })),
    subtotalCents,
    discountPercentage: normalizedDiscountPercentage,
    discountAmountCents: resolvedDiscountAmountCents,
    serviceChargePercentage: normalizedServiceChargePercentage,
    serviceChargeAmountCents,
    taxPercentage: normalizedTaxPercentage,
    taxAmountCents,
    grandTotalCents: taxableWithServiceChargeCents + (taxAmountCents ?? 0),
    receiptSettings: receiptSettings ?? null
  }
}

export function getReceiptDiscountLabel(payload: Pick<ReceiptPayload, 'discountPercentage' | 'discountAmountCents'>) {
  if (!payload.discountAmountCents) {
    return null
  }

  return payload.discountPercentage ? `Discount (${payload.discountPercentage}%)` : 'Discount'
}

export function buildBluetoothPrintJson(payload: ReceiptPayload) {
  const separator = '--------------------------------'
  const qrValue = buildReceiptQrValue(payload)
  const settings = getReceiptDisplaySettings(payload)
  const taxRegistrationLine = getReceiptTaxRegistrationLine(payload)
  const itemNameColumnWidth = 16
  const quantityColumnWidth = 4
  const amountColumnWidth = 9
  const headerRow = toReceiptItemRow(
    'Item',
    'Qty',
    'Price',
    itemNameColumnWidth,
    quantityColumnWidth,
    amountColumnWidth
  )
  const discountLabel = getReceiptDiscountLabel(payload)
  const lines: Array<Record<string, number | string>> = [
    {
      type: 0,
      content: settings.name,
      bold: 1,
      align: 1,
      format: 2
    },
    ...(settings.address
      ? [
          {
            type: 0,
            content: settings.address,
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(settings.phone
      ? [
          {
            type: 0,
            content: settings.phone,
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(settings.receiptHeader
      ? [
          {
            type: 0,
            content: settings.receiptHeader,
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(taxRegistrationLine
      ? [
          {
            type: 0,
            content: taxRegistrationLine,
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    {
      type: 0,
      content: separator,
      bold: 0,
      align: 1,
      format: 0
    },
    {
      type: 0,
      content: `Printed ${formatReceiptTimestamp(payload.generatedAt)}`,
      bold: 0,
      align: 1,
      format: 4
    },
    {
      type: 0,
      content: ' ',
      bold: 0,
      align: 0,
      format: 0
    },
    {
      type: 0,
      content: `Guest: ${payload.guestName}`,
      bold: 1,
      align: 0,
      format: 0
    },
    {
      type: 0,
      content: separator,
      bold: 0,
      align: 1,
      format: 0
    }
  ]

  for (const order of payload.orders) {
    lines.push({
      type: 0,
      content: `Order ${order.id.slice(0, 8)}  ${formatReceiptTimestamp(order.createdAt)}`,
      bold: 1,
      align: 0,
      format: 0
    })

    lines.push({
      type: 0,
      content: headerRow,
      bold: 1,
      align: 0,
      format: 0
    })

    for (const item of order.items) {
      lines.push({
        type: 0,
        content: toReceiptItemRow(
          item.name,
          String(item.quantity),
          toReceiptAmountColumn(item.lineTotalCents),
          itemNameColumnWidth,
          quantityColumnWidth,
          amountColumnWidth
        ),
        bold: 0,
        align: 0,
        format: 0
      })
    }

    if (order.note) {
      lines.push({
        type: 0,
        content: `Note: ${order.note}`,
        bold: 0,
        align: 0,
        format: 0
      })
    }

    lines.push({
      type: 0,
      content: `Order total  ${toReceiptPrice(order.totalCents)}`,
      bold: 1,
      align: 2,
      format: 0
    })

    lines.push({
      type: 0,
      content: separator,
      bold: 0,
      align: 1,
      format: 0
    })
  }

  lines.push(
    {
      type: 0,
      content: separator,
      bold: 0,
      align: 1,
      format: 0
    },
    ...(discountLabel && payload.discountAmountCents
      ? [
          {
            type: 0,
            content: `${discountLabel}  -${toReceiptPrice(payload.discountAmountCents)}`,
            bold: 0,
            align: 2,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(payload.serviceChargePercentage && payload.serviceChargeAmountCents
      ? [
          {
            type: 0,
            content: `Service charge (${payload.serviceChargePercentage}%)  ${toReceiptPrice(payload.serviceChargeAmountCents)}`,
            bold: 0,
            align: 2,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(payload.taxPercentage && payload.taxAmountCents
      ? [
          {
            type: 0,
            content: `${settings.taxRegistrationLabel ?? 'Tax'} (${payload.taxPercentage}%)  ${toReceiptPrice(payload.taxAmountCents)}`,
            bold: 0,
            align: 2,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    {
      type: 0,
      content: `Grand total  ${toReceiptPrice(payload.grandTotalCents)}`,
      bold: 1,
      align: 2,
      format: 0
    },
    {
      type: 0,
      content: ' ',
      bold: 0,
      align: 0,
      format: 0
    },
    ...(qrValue
      ? [
          {
            type: 0,
            content: 'Scan this QR code to pay.',
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>,
          {
            type: 3,
            value: qrValue,
            size: 200,
            align: 1
          } satisfies Record<string, number | string>
        ]
      : []),
    ...(settings.receiptFooter
      ? [
          {
            type: 0,
            content: settings.receiptFooter,
            bold: 0,
            align: 1,
            format: 0
          } satisfies Record<string, number | string>
        ]
      : []),
    {
      type: 0,
      content: ' ',
      bold: 0,
      align: 0,
      format: 0
    },
    {
      type: 0,
      content: ' ',
      bold: 0,
      align: 0,
      format: 0
    }
  )

  return Object.fromEntries(
    lines.map((line, index) => [index.toString().padStart(4, '0'), line])
  )
}

export function isReceiptPayload(value: unknown): value is ReceiptPayload {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as ReceiptPayload
  const isOptionalNumber = (item: unknown) =>
    item === undefined || item === null || typeof item === 'number'

  return (
    typeof candidate.generatedAt === 'string' &&
    typeof candidate.guestName === 'string' &&
    typeof candidate.subtotalCents === 'number' &&
    isOptionalNumber(candidate.serviceChargePercentage) &&
    isOptionalNumber(candidate.serviceChargeAmountCents) &&
    isOptionalNumber(candidate.taxPercentage) &&
    isOptionalNumber(candidate.taxAmountCents) &&
    typeof candidate.grandTotalCents === 'number' &&
    (candidate.receiptSettings === undefined ||
      candidate.receiptSettings === null ||
      typeof candidate.receiptSettings === 'object') &&
    Array.isArray(candidate.orders)
  )
}
