import type { AdminOrder, AdminSession } from '@/lib/admin-data'

export const cafeReceiptHeader = {
  name: "Cheekoo's Cafe",
  address: 'Tanda, Kangra, HP',
  phone: '8629822304'
} as const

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
  grandTotalCents: number
}

type BuildReceiptPayloadOptions = {
  activeSession: Pick<AdminSession, 'guest_name'> | null
  recentOrders: AdminOrder[]
  discountPercentage?: number | null
  discountAmountCents?: number | null
}

type BuildReceiptPayloadForOrdersOptions = {
  guestName: string
  orders: AdminOrder[]
  discountPercentage?: number | null
  discountAmountCents?: number | null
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
  const params = new URLSearchParams({
    pa: 'SBIBHIM.INSTANT73394218716016620@sbipay',
    pn: cafeReceiptHeader.name,
    cu: 'INR',
    tn: "Cheekoo's Bill"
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
  discountAmountCents
}: BuildReceiptPayloadOptions): ReceiptPayload | null {
  if (!activeSession) {
    return null
  }

  return buildReceiptPayloadForOrders({
    guestName: activeSession.guest_name,
    orders: recentOrders,
    discountPercentage,
    discountAmountCents
  })
}

export function buildReceiptPayloadForOrders({
  guestName,
  orders,
  discountPercentage,
  discountAmountCents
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
    grandTotalCents: subtotalCents - (resolvedDiscountAmountCents ?? 0)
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
      content: cafeReceiptHeader.name,
      bold: 1,
      align: 1,
      format: 2
    },
    {
      type: 0,
      content: cafeReceiptHeader.address,
      bold: 0,
      align: 1,
      format: 0
    },
    {
      type: 0,
      content: cafeReceiptHeader.phone,
      bold: 0,
      align: 1,
      format: 0
    },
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
    {
      type: 0,
      content: 'Scan this QR code to pay.',
      bold: 0,
      align: 1,
      format: 0
    },
    {
      type: 3,
      value: qrValue,
      size: 200,
      align: 1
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

  return (
    typeof candidate.generatedAt === 'string' &&
    typeof candidate.guestName === 'string' &&
    typeof candidate.subtotalCents === 'number' &&
    typeof candidate.grandTotalCents === 'number' &&
    Array.isArray(candidate.orders)
  )
}
