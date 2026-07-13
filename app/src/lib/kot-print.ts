import type { AdminOrder } from '@/lib/admin-data'
import { cafeReceiptHeader, formatReceiptTimestamp } from '@/lib/receipt-print'

export type KotPayloadItem = {
  name: string
  portion: 'half' | 'full' | null
  quantity: number
}

export type KotPayloadOrder = {
  id: string
  createdAt: string
  note: string | null
  orderedByName: string
  items: KotPayloadItem[]
}

export type KotPayload = {
  generatedAt: string
  tableLabel: string
  guestName: string
  orders: KotPayloadOrder[]
}

type BuildKotPayloadForOrdersOptions = {
  tableLabel: string
  guestName: string
  orders: AdminOrder[]
}

function toKotItemName(item: KotPayloadItem) {
  return item.portion ? `${item.name} (${item.portion})` : item.name
}

function toKotItemRow(item: KotPayloadItem, itemNameColumnWidth: number, quantityColumnWidth: number) {
  const itemName = toKotItemName(item)
  const truncatedName =
    itemName.length > itemNameColumnWidth
      ? `${itemName.slice(0, itemNameColumnWidth - 1).trimEnd()}.`
      : itemName

  return `${truncatedName.padEnd(itemNameColumnWidth)} ${String(item.quantity).padStart(quantityColumnWidth)}`
}

export function buildKotPayloadForOrders({
  tableLabel,
  guestName,
  orders
}: BuildKotPayloadForOrdersOptions): KotPayload {
  const orderedOrders = [...orders].sort(
    (left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
  )

  return {
    generatedAt: new Date().toISOString(),
    tableLabel: tableLabel.trim() || 'Table',
    guestName: guestName.trim() || 'Guest',
    orders: orderedOrders.map((order) => ({
      id: order.id,
      createdAt: order.created_at,
      note: order.note,
      orderedByName: order.ordered_by_name,
      items: [
        ...order.items.filter((item) => Boolean(item.menu_item_id)),
        ...order.items.filter((item) => !item.menu_item_id)
      ].map((item) => ({
        name: item.item_name,
        portion: item.portion,
        quantity: item.quantity
      }))
    }))
  }
}

export function buildKotBluetoothPrintJson(payload: KotPayload) {
  const separator = '--------------------------------'
  const itemNameColumnWidth = 25
  const quantityColumnWidth = 4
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
      content: 'KITCHEN ORDER TICKET',
      bold: 1,
      align: 1,
      format: 1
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
      content: `Table: ${payload.tableLabel}`,
      bold: 1,
      align: 0,
      format: 0
    },
    {
      type: 0,
      content: `Guest: ${payload.guestName}`,
      bold: 0,
      align: 0,
      format: 0
    },
    {
      type: 0,
      content: `Printed ${formatReceiptTimestamp(payload.generatedAt)}`,
      bold: 0,
      align: 0,
      format: 4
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
    lines.push(
      {
        type: 0,
        content: `Order ${order.id.slice(0, 8)}  ${formatReceiptTimestamp(order.createdAt)}`,
        bold: 1,
        align: 0,
        format: 0
      },
      {
        type: 0,
        content: `By: ${order.orderedByName}`,
        bold: 0,
        align: 0,
        format: 0
      },
      {
        type: 0,
        content: `Item${' '.repeat(itemNameColumnWidth - 4)} Qty`,
        bold: 1,
        align: 0,
        format: 0
      }
    )

    for (const item of order.items) {
      lines.push({
        type: 0,
        content: toKotItemRow(item, itemNameColumnWidth, quantityColumnWidth),
        bold: 0,
        align: 0,
        format: 0
      })
    }

    if (order.note) {
      lines.push({
        type: 0,
        content: `Note: ${order.note}`,
        bold: 1,
        align: 0,
        format: 0
      })
    }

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

export function isKotPayload(value: unknown): value is KotPayload {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as KotPayload

  return (
    typeof candidate.generatedAt === 'string' &&
    typeof candidate.tableLabel === 'string' &&
    typeof candidate.guestName === 'string' &&
    Array.isArray(candidate.orders)
  )
}
