import {
  getAdminTabDetailData,
  type AdminOrderItem
} from '@/lib/backend/supabase/admin-data'
import { mutationError } from '@/lib/backend/supabase/admin-live-ordering'
import type {
  AddTabPaymentInput,
  AddTabPaymentResult,
  CloseOutCheckInput,
  CloseOutCheckResult,
  CreateTabInput,
  CreateTabResult,
  GetOutCheckReceiptInput,
  GetOutCheckReceiptResult,
  TransferOutCheckToTabInput,
  TransferTableSessionToTabInput,
  TransferToTabResult
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function getOutCheckReceipt({
  outCheckId
}: GetOutCheckReceiptInput): Promise<GetOutCheckReceiptResult> {
  const supabase = createServerSupabaseClient()
  const { data: outCheck, error: outCheckError } = await supabase
    .from('out_checks')
    .select('id, customer_name')
    .eq('id', outCheckId)
    .maybeSingle()

  if (outCheckError || !outCheck) {
    return mutationError('That out check could not be found.', 404, {
      code: 'out_check_not_found',
      context: 'admin.outChecks.receipt.loadOutCheck',
      cause: outCheckError
    })
  }

  const { data: orders, error: ordersError } = await supabase
    .from('orders')
    .select(
      'id, table_id, out_check_id, created_at, status, note, total_cents, session_id, ordered_by_name, ordered_by_phone'
    )
    .eq('out_check_id', outCheck.id)
    .order('created_at', { ascending: true })

  if (ordersError || !orders?.length) {
    return mutationError('Could not load the out-check orders.', 500, {
      code: 'out_check_orders_load_failed',
      context: 'admin.outChecks.receipt.loadOrders',
      cause: ordersError
    })
  }

  const { data: orderItems, error: orderItemsError } = await supabase
    .from('order_items')
    .select('id, order_id, menu_item_id, item_name, portion, quantity, unit_price_cents, line_total_cents')
    .in('order_id', orders.map((order) => order.id))

  if (orderItemsError) {
    return mutationError('Could not load the order items.', 500, {
      code: 'out_check_order_items_load_failed',
      context: 'admin.outChecks.receipt.loadOrderItems',
      cause: orderItemsError
    })
  }

  const itemsByOrderId = new Map<string, AdminOrderItem[]>()
  for (const item of orderItems ?? []) {
    const items = itemsByOrderId.get(item.order_id) ?? []
    items.push(item)
    itemsByOrderId.set(item.order_id, items)
  }

  return {
    ok: true,
    guestName: outCheck.customer_name,
    orders: orders.map((order) => ({
      ...order,
      guest_name: null,
      items: itemsByOrderId.get(order.id) ?? []
    }))
  }
}

export async function closeOutCheck({
  outCheckId
}: CloseOutCheckInput): Promise<CloseOutCheckResult> {
  const supabase = createServerSupabaseClient()
  const { error } = await supabase.rpc('close_out_check', {
    p_out_check_id: outCheckId
  })

  if (error) {
    return mutationError('Could not close the out check. It may already be closed.', 400, {
      code: 'out_check_close_failed',
      context: 'admin.outChecks.close',
      cause: error
    })
  }

  return {
    ok: true
  }
}

export async function transferOutCheckToTab({
  outCheckId,
  tabAccountId
}: TransferOutCheckToTabInput): Promise<TransferToTabResult> {
  const supabase = createServerSupabaseClient()
  const { error } = await supabase.rpc('transfer_out_check_to_tab', {
    p_out_check_id: outCheckId,
    p_tab_account_id: tabAccountId
  })

  if (error) {
    return mutationError('Could not transfer the out check to tab.', 400, {
      code: 'out_check_tab_transfer_failed',
      context: 'admin.outChecks.transferToTab',
      cause: error
    })
  }

  return {
    ok: true
  }
}

export async function transferTableSessionToTab({
  tableId,
  sessionId,
  tabAccountId
}: TransferTableSessionToTabInput): Promise<TransferToTabResult> {
  const supabase = createServerSupabaseClient()
  const { error } = await supabase.rpc('transfer_table_session_to_tab', {
    p_session_id: sessionId,
    p_table_id: tableId,
    p_tab_account_id: tabAccountId
  })

  if (error) {
    return mutationError('Could not transfer the table session to tab.', 400, {
      code: 'table_session_tab_transfer_failed',
      context: 'admin.tables.session.transferToTab',
      cause: error
    })
  }

  return {
    ok: true
  }
}

export async function createTab({ name, phone }: CreateTabInput): Promise<CreateTabResult> {
  const supabase = createServerSupabaseClient()
  const { data: tab, error } = await supabase
    .from('tab_accounts')
    .insert({
      name,
      phone
    })
    .select('id, name, phone, is_active, created_at, updated_at')
    .single()

  if (error || !tab) {
    if (error?.code === '23505') {
      return mutationError('A tab account already exists for that phone number.', 409, {
        code: 'tab_phone_duplicate'
      })
    }

    return mutationError('Could not create the tab account.', 500, {
      code: 'tab_create_failed',
      context: 'admin.tabs.post',
      cause: error
    })
  }

  return {
    ok: true,
    tab
  }
}

export async function addTabPayment({
  tabId,
  amountCents
}: AddTabPaymentInput): Promise<AddTabPaymentResult> {
  const detail = await getAdminTabDetailData(tabId)

  if (!detail) {
    return mutationError('Tab account not found.', 404, {
      code: 'tab_not_found'
    })
  }

  if (!detail.tab.is_active) {
    return mutationError('That tab account is inactive.', 400, {
      code: 'tab_inactive'
    })
  }

  if (amountCents > detail.tab.due_cents) {
    return mutationError('Payment cannot be more than the remaining tab due.', 400, {
      code: 'tab_payment_overpayment'
    })
  }

  const supabase = createServerSupabaseClient()
  const { data: payment, error } = await supabase
    .from('tab_payments')
    .insert({
      tab_account_id: tabId,
      amount_cents: amountCents
    })
    .select('id, tab_account_id, amount_cents, created_at')
    .single()

  if (error || !payment) {
    return mutationError('Could not record the tab payment.', 500, {
      code: 'tab_payment_create_failed',
      context: 'admin.tabs.payments.post',
      cause: error
    })
  }

  return {
    ok: true,
    payment
  }
}
