import type { AdminOrder } from '@/lib/admin-data'
import { buildReceiptPayloadForOrders, type ReceiptSettings } from '@/lib/receipt-print'

type TableReceiptInput = {
  accessibleSessionId: string | null
  activeOrdererName: string
  guestName: string | null | undefined
  orders: Array<{
    created_at: string
    id: string
    note: string | null
    order_items?: Array<{
      item_name: string
      line_total_cents: number
      quantity: number
    }> | null
    ordered_by_name: string
    ordered_by_phone?: string | null
    status: string
    total_cents: number
  }> | null
  receiptSettings?: ReceiptSettings | null
  tableId: string
}

export function buildTableReceiptPayload({
  accessibleSessionId,
  activeOrdererName,
  guestName,
  orders,
  receiptSettings,
  tableId
}: TableReceiptInput) {
  const receiptOrders = toReceiptOrders({
    accessibleSessionId,
    guestName,
    orders,
    tableId
  })

  return accessibleSessionId && receiptOrders.length > 0
    ? buildReceiptPayloadForOrders({
      guestName: guestName || activeOrdererName || 'Guest',
      orders: receiptOrders,
      receiptSettings
    })
    : null
}

function toReceiptOrders({
  accessibleSessionId,
  guestName,
  orders,
  tableId
}: Omit<TableReceiptInput, 'activeOrdererName'>): AdminOrder[] {
  return (orders ?? []).map((order) => ({
    id: order.id,
    table_id: tableId,
    out_check_id: null,
    created_at: order.created_at,
    status: order.status as AdminOrder['status'],
    note: order.note,
    total_cents: order.total_cents,
    session_id: accessibleSessionId,
    guest_name: guestName ?? null,
    ordered_by_name: order.ordered_by_name,
    ordered_by_phone: order.ordered_by_phone ?? '',
    items: (order.order_items ?? []).map((item, index) => ({
      id: `${order.id}-${index}`,
      menu_item_id: null,
      item_name: item.item_name,
      portion: null,
      quantity: item.quantity,
      unit_price_cents:
        item.quantity > 0 ? Math.round(item.line_total_cents / item.quantity) : item.line_total_cents,
      line_total_cents: item.line_total_cents
    }))
  }))
}
