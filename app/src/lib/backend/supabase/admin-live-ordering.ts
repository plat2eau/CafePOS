import type {
  BackendMutationError,
  ClearTableSessionInput,
  ClearTableSessionResult,
  OrderStatus,
  UpdateOrderItemInput,
  UpdateOrderItemResult,
  UpdateOrderStatusInput,
  UpdateOrderStatusResult
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export function mutationError(
  message: string,
  status: number,
  details: Omit<BackendMutationError, 'ok' | 'message' | 'status'>
): BackendMutationError {
  return {
    ok: false,
    message,
    status,
    ...details
  }
}

export async function updateOrderStatus(
  input: UpdateOrderStatusInput
): Promise<UpdateOrderStatusResult> {
  const supabase = createServerSupabaseClient()
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, table_id')
    .eq('id', input.orderId)
    .eq('table_id', input.tableId)
    .maybeSingle()

  if (orderError || !order) {
    return mutationError('That order could not be found for this table.', 404, {
      code: 'order_not_found',
      context: 'admin.orders.updateStatus.loadOrder',
      cause: orderError
    })
  }

  const { error: updateError } = await supabase
    .from('orders')
    .update({
      status: input.nextStatus,
      updated_at: input.now ?? new Date().toISOString()
    })
    .eq('id', input.orderId)

  if (updateError) {
    return mutationError('Could not update the order status.', 500, {
      code: 'order_status_update_failed',
      context: 'admin.orders.updateStatus.updateOrder',
      cause: updateError
    })
  }

  return {
    ok: true
  }
}

export async function updateOrderItem(
  input: UpdateOrderItemInput
): Promise<UpdateOrderItemResult> {
  const supabase = createServerSupabaseClient()
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, table_id, status, archived_at')
    .eq('id', input.orderId)
    .is('archived_at', null)
    .maybeSingle()

  if (orderError || !order) {
    return mutationError('That order could not be found.', 404, {
      code: 'order_not_found',
      context: 'admin.orders.updateItem.loadOrder',
      cause: orderError
    })
  }

  const { data: orderItem, error: itemError } = await supabase
    .from('order_items')
    .select('id, order_id, quantity, unit_price_cents')
    .eq('id', input.itemId)
    .eq('order_id', input.orderId)
    .maybeSingle()

  if (itemError || !orderItem) {
    return mutationError('That order item could not be found.', 404, {
      code: 'order_item_not_found',
      context: 'admin.orders.updateItem.loadOrderItem',
      cause: itemError
    })
  }

  if (!Number.isInteger(orderItem.quantity) || orderItem.quantity <= 0) {
    return mutationError('That order item has an invalid quantity.', 400, {
      code: 'invalid_order_item_quantity'
    })
  }

  if (input.action === 'decrement' && orderItem.quantity > 1) {
    const nextQuantity = orderItem.quantity - 1
    const { error: updateItemError } = await supabase
      .from('order_items')
      .update({
        quantity: nextQuantity,
        line_total_cents: orderItem.unit_price_cents * nextQuantity
      })
      .eq('id', input.itemId)

    if (updateItemError) {
      return mutationError('Could not update the order item.', 500, {
        code: 'order_item_update_failed',
        context: 'admin.orders.updateItem.updateItem',
        cause: updateItemError
      })
    }
  } else {
    const { error: deleteItemError } = await supabase
      .from('order_items')
      .delete()
      .eq('id', input.itemId)
      .eq('order_id', input.orderId)

    if (deleteItemError) {
      return mutationError('Could not remove the order item.', 500, {
        code: 'order_item_delete_failed',
        context: 'admin.orders.updateItem.deleteItem',
        cause: deleteItemError
      })
    }
  }

  const { data: remainingItems, error: remainingItemsError } = await supabase
    .from('order_items')
    .select('id, line_total_cents')
    .eq('order_id', input.orderId)

  if (remainingItemsError) {
    return mutationError('Could not recalculate the order total.', 500, {
      code: 'order_total_recalculate_failed',
      context: 'admin.orders.updateItem.remainingItems',
      cause: remainingItemsError
    })
  }

  const remainingTotalCents = (remainingItems ?? []).reduce(
    (sum, item) => sum + item.line_total_cents,
    0
  )
  const nextStatus: OrderStatus = remainingTotalCents === 0 ? 'cancelled' : order.status

  const { error: updateOrderError } = await supabase
    .from('orders')
    .update({
      status: nextStatus,
      total_cents: remainingTotalCents,
      updated_at: input.now ?? new Date().toISOString()
    })
    .eq('id', input.orderId)

  if (updateOrderError) {
    return mutationError('Could not update the order.', 500, {
      code: 'order_update_failed',
      context: 'admin.orders.updateItem.updateOrder',
      cause: updateOrderError
    })
  }

  return {
    ok: true,
    tableId: order.table_id,
    message:
      remainingTotalCents === 0
        ? 'Last item removed and order cancelled.'
        : input.action === 'decrement'
          ? 'Order item quantity updated.'
          : 'Order item removed.'
  }
}

export async function clearTableSession(
  input: ClearTableSessionInput
): Promise<ClearTableSessionResult> {
  const supabase = createServerSupabaseClient()
  const { data: session, error: sessionError } = await supabase
    .from('table_sessions')
    .select('id, table_id, status')
    .eq('id', input.sessionId)
    .eq('table_id', input.tableId)
    .maybeSingle()

  if (sessionError || !session) {
    return mutationError('Table session could not be found.', 404, {
      code: 'session_not_found',
      context: 'admin.tableSessions.clear.loadSession',
      cause: sessionError
    })
  }

  if (session.status !== 'active') {
    return mutationError('Table session is not active.', 400, {
      code: 'session_inactive'
    })
  }

  const now = input.now ?? new Date().toISOString()
  const { error: closeError } = await supabase
    .from('table_sessions')
    .update({
      status: 'closed',
      closed_at: now,
      closed_reason: 'Cleared by staff'
    })
    .eq('id', input.sessionId)

  if (closeError) {
    return mutationError('Could not clear the table session.', 500, {
      code: 'clear_failed',
      context: 'admin.tableSessions.clear.closeSession',
      cause: closeError
    })
  }

  const { error: archiveOrdersError } = await supabase
    .from('orders')
    .update({
      archived_at: now,
      updated_at: now
    })
    .eq('session_id', input.sessionId)
    .is('archived_at', null)

  if (archiveOrdersError) {
    return mutationError('Could not archive table orders.', 500, {
      code: 'clear_failed',
      context: 'admin.tableSessions.clear.archiveOrders',
      cause: archiveOrdersError
    })
  }

  const { error: resolveRequestsError } = await supabase
    .from('service_requests')
    .update({
      status: 'resolved',
      resolved_at: now
    })
    .eq('session_id', input.sessionId)
    .eq('status', 'open')

  if (resolveRequestsError) {
    return mutationError('Could not resolve table service requests.', 500, {
      code: 'clear_failed',
      context: 'admin.tableSessions.clear.resolveRequests',
      cause: resolveRequestsError
    })
  }

  return {
    ok: true
  }
}
