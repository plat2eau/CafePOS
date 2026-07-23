import type { AdminDashboardOrderDetail } from '@/lib/admin-data'
import type { DashboardOrderGroup } from './types'

export function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

export function formatOrderTimestamp(value: string, timezone: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(new Date(value))
}

export function getPlacedByName(order: AdminDashboardOrderDetail) {
  return order.orderedByName || order.guestName || order.outCheckCustomerName || 'Guest'
}

export function getGuestName(order: AdminDashboardOrderDetail) {
  return order.guestName || order.outCheckCustomerName || order.orderedByName || 'Guest'
}

export function getCustomerPhone(order: AdminDashboardOrderDetail) {
  return (
    order.orderedByPhone ||
    order.guestPhone ||
    order.outCheckCustomerPhone ||
    'No phone captured'
  )
}

export function getItemCount(order: AdminDashboardOrderDetail) {
  return order.items.reduce((count, item) => count + item.quantity, 0)
}

export function getPortionLabel(portion: AdminDashboardOrderDetail['items'][number]['portion']) {
  if (!portion) {
    return null
  }

  return portion === 'half' ? 'Half' : 'Full'
}

export function buildOrderGroups(orders: AdminDashboardOrderDetail[]) {
  const groups = new Map<string, DashboardOrderGroup>()

  for (const order of orders) {
    const key = getGroupKey(order)
    const existing = groups.get(key)

    if (existing) {
      existing.totalCents += order.totalCents
      existing.billableTotalCents += order.status === 'cancelled' ? 0 : order.totalCents
      existing.itemCount += getItemCount(order)
      existing.orders.push(order)

      if (new Date(order.createdAt).getTime() < new Date(existing.time).getTime()) {
        existing.time = order.createdAt
      }

      continue
    }

    const type = getGroupType(order)

    groups.set(key, {
      id: key,
      type,
      title: type === 'table_session' ? 'Table session' : 'Out check',
      location: getOrderLocation(order),
      name: getGroupName(order),
      phone: getGroupPhone(order),
      time: getGroupTime(order),
      totalCents: order.totalCents,
      billableTotalCents: order.status === 'cancelled' ? 0 : order.totalCents,
      itemCount: getItemCount(order),
      orders: [order]
    })
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      orders: [...group.orders].sort(
        (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
      )
    }))
    .sort((left, right) => new Date(right.time).getTime() - new Date(left.time).getTime())
}

export function getOrderGroupsSummary(orderGroups: DashboardOrderGroup[]) {
  const tableGroups = orderGroups.filter((group) => group.type === 'table_session')
  const outCheckGroups = orderGroups.filter((group) => group.type === 'out_check')

  return {
    totalCents: orderGroups.reduce((sum, group) => sum + group.billableTotalCents, 0),
    tableSessionCount: tableGroups.length,
    tableTotalCents: tableGroups.reduce((sum, group) => sum + group.billableTotalCents, 0),
    outCheckCount: outCheckGroups.length,
    outCheckTotalCents: outCheckGroups.reduce((sum, group) => sum + group.billableTotalCents, 0)
  }
}

function getOrderLocation(order: AdminDashboardOrderDetail) {
  return order.tableId ? order.tableLabel ?? `Table ${order.tableId.slice(0, 8)}` : 'Out check'
}

function getGroupKey(order: AdminDashboardOrderDetail) {
  if (order.sessionId || order.tableId) {
    return `table-${order.sessionId ?? order.tableId ?? order.id}`
  }

  return `out-${order.outCheckId ?? order.id}`
}

function getGroupType(order: AdminDashboardOrderDetail): DashboardOrderGroup['type'] {
  return order.sessionId || order.tableId ? 'table_session' : 'out_check'
}

function getGroupName(order: AdminDashboardOrderDetail) {
  if (getGroupType(order) === 'table_session') {
    return order.guestName || order.orderedByName || 'Guest'
  }

  return order.outCheckCustomerName || order.orderedByName || 'Guest'
}

function getGroupPhone(order: AdminDashboardOrderDetail) {
  if (getGroupType(order) === 'table_session') {
    return order.guestPhone || order.orderedByPhone || 'No phone captured'
  }

  return order.outCheckCustomerPhone || order.orderedByPhone || 'No phone captured'
}

function getGroupTime(order: AdminDashboardOrderDetail) {
  return order.sessionStartedAt || order.outCheckCreatedAt || order.createdAt
}
