import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { getAdminAuthContext } from '@/lib/admin-auth'
import { apiError, logApiError, unauthorizedApiError } from '@/lib/api-errors'
import { createServerSupabaseClient } from '@/lib/supabase/server'

type OnlineOrderAction = 'accept' | 'reject' | 'cancel' | 'convert'

type RouteContext = {
  params: Promise<{
    requestId: string
  }>
}

function generateSessionPin() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

function revalidateAdminPaths(tableId?: string | null) {
  revalidatePath('/admin/sessions')
  revalidatePath('/api/admin/overview')

  if (tableId) {
    revalidatePath(`/table/${tableId}`)
    revalidatePath(`/table/${tableId}/orders`)
    revalidatePath(`/admin/sessions/${tableId}`)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await getAdminAuthContext()

  if (!auth) {
    return unauthorizedApiError()
  }

  const { requestId } = await context.params
  const body = (await request.json().catch(() => null)) as
    | {
        action?: OnlineOrderAction
        tableId?: string
      }
    | null
  const action = body?.action

  if (action !== 'accept' && action !== 'reject' && action !== 'cancel' && action !== 'convert') {
    return apiError('Choose a valid online request action.', 400, { code: 'invalid_action' })
  }

  const supabase = createServerSupabaseClient()

  if (action === 'accept' || action === 'reject' || action === 'cancel') {
    const nextStatus = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'cancelled'
    const { error } = await supabase
      .from('online_order_requests')
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', requestId)
      .in('status', ['new', 'accepted'])

    if (error) {
      return apiError('Could not update the online request.', 500, {
        code: 'online_request_update_failed',
        context: 'admin.onlineOrders.patch.status',
        cause: error
      })
    }

    revalidateAdminPaths()
    return NextResponse.json({ ok: true, message: `Request ${nextStatus}.` })
  }

  const { data: onlineRequest, error: requestError } = await supabase
    .from('online_order_requests')
    .select(
      'id, mode, status, customer_name, customer_phone, requested_at, party_size, seating_preference, delivery_address, note, total_cents'
    )
    .eq('id', requestId)
    .maybeSingle()

  if (requestError || !onlineRequest) {
    return apiError('Online request could not be found.', 404, {
      code: 'online_request_not_found',
      context: 'admin.onlineOrders.patch.convert.loadRequest',
      cause: requestError
    })
  }

  if (onlineRequest.status !== 'accepted') {
    return apiError('Accept the online request before converting it.', 400, {
      code: 'online_request_not_accepted'
    })
  }

  const { data: requestItems, error: itemsError } = await supabase
    .from('online_order_request_items')
    .select('menu_item_id, item_name, portion, quantity, unit_price_cents, line_total_cents')
    .eq('online_order_request_id', requestId)

  if (itemsError || !requestItems?.length) {
    return apiError('Could not load the online request items.', 500, {
      code: 'online_request_items_load_failed',
      context: 'admin.onlineOrders.patch.convert.loadItems',
      cause: itemsError
    })
  }

  let activeSessionId: string | null = null
  let activeOutCheckId: string | null = null
  const tableId = body?.tableId?.trim() || null
  const convertToTable = onlineRequest.mode === 'reservation'

  if (convertToTable) {
    if (!tableId) {
      return apiError('Choose a table for this reservation request.', 400, {
        code: 'table_required'
      })
    }

    const { data: table, error: tableError } = await supabase
      .from('tables')
      .select('id, is_active')
      .eq('id', tableId)
      .maybeSingle()

    if (tableError || !table || !table.is_active) {
      return apiError('That table is not available.', 400, {
        code: 'table_unavailable',
        context: 'admin.onlineOrders.patch.convert.table',
        cause: tableError
      })
    }

    const { data: existingSession, error: sessionError } = await supabase
      .from('table_sessions')
      .select('id')
      .eq('table_id', tableId)
      .eq('status', 'active')
      .maybeSingle()

    if (sessionError) {
      return apiError('Could not load the current table session.', 500, {
        code: 'table_session_load_failed',
        context: 'admin.onlineOrders.patch.convert.session',
        cause: sessionError
      })
    }

    if (existingSession) {
      activeSessionId = existingSession.id
    } else {
      const now = new Date().toISOString()
      const { data: createdSession, error: createSessionError } = await supabase
        .from('table_sessions')
        .insert({
          table_id: tableId,
          guest_name: onlineRequest.customer_name,
          guest_phone: onlineRequest.customer_phone,
          session_pin: generateSessionPin(),
          last_active_at: now
        })
        .select('id')
        .single()

      if (createSessionError || !createdSession) {
        return apiError('Could not create the table session.', 500, {
          code: 'table_session_create_failed',
          context: 'admin.onlineOrders.patch.convert.createSession',
          cause: createSessionError
        })
      }

      activeSessionId = createdSession.id
    }
  } else {
    const { data: outCheck, error: outCheckError } = await supabase
      .from('out_checks')
      .insert({
        customer_name: onlineRequest.customer_name,
        customer_phone: onlineRequest.customer_phone
      })
      .select('id')
      .single()

    if (outCheckError || !outCheck) {
      return apiError('Could not create the out check.', 500, {
        code: 'out_check_create_failed',
        context: 'admin.onlineOrders.patch.convert.createOutCheck',
        cause: outCheckError
      })
    }

    activeOutCheckId = outCheck.id
  }

  const orderNote = [
    onlineRequest.mode === 'reservation' ? 'Online reservation pre-order' : `Online ${onlineRequest.mode}`,
    onlineRequest.requested_at ? `Requested time: ${onlineRequest.requested_at}` : null,
    onlineRequest.delivery_address ? `Address: ${onlineRequest.delivery_address}` : null,
    onlineRequest.seating_preference ? `Seating: ${onlineRequest.seating_preference}` : null,
    onlineRequest.note
  ].filter(Boolean).join('\n')

  const { data: createdOrder, error: orderError } = await supabase
    .from('orders')
    .insert({
      order_type: convertToTable ? 'table' : 'out',
      session_id: convertToTable ? activeSessionId : null,
      table_id: convertToTable ? tableId : null,
      out_check_id: convertToTable ? null : activeOutCheckId,
      ordered_by_name: onlineRequest.customer_name,
      ordered_by_phone: onlineRequest.customer_phone,
      note: orderNote || null,
      total_cents: onlineRequest.total_cents
    })
    .select('id')
    .single()

  if (orderError || !createdOrder) {
    if (activeOutCheckId) {
      await supabase.from('out_checks').delete().eq('id', activeOutCheckId)
    }

    return apiError('Could not create the POS order.', 500, {
      code: 'order_create_failed',
      context: 'admin.onlineOrders.patch.convert.createOrder',
      cause: orderError
    })
  }

  const { error: orderItemsError } = await supabase
    .from('order_items')
    .insert(
      requestItems.map((item) => ({
        order_id: createdOrder.id,
        menu_item_id: item.menu_item_id,
        item_name: item.item_name,
        portion: item.portion,
        quantity: item.quantity,
        unit_price_cents: item.unit_price_cents,
        line_total_cents: item.line_total_cents
      }))
    )

  if (orderItemsError) {
    await supabase.from('orders').delete().eq('id', createdOrder.id)
    if (activeOutCheckId) {
      await supabase.from('out_checks').delete().eq('id', activeOutCheckId)
    }

    return apiError('Could not save the POS order items.', 500, {
      code: 'order_items_create_failed',
      context: 'admin.onlineOrders.patch.convert.createOrderItems',
      cause: orderItemsError
    })
  }

  const { error: requestUpdateError } = await supabase
    .from('online_order_requests')
    .update({
      status: 'converted',
      converted_order_id: createdOrder.id,
      converted_out_check_id: activeOutCheckId,
      converted_session_id: activeSessionId,
      updated_at: new Date().toISOString()
    })
    .eq('id', requestId)

  if (requestUpdateError) {
    logApiError('admin.onlineOrders.patch.convert.updateRequest', requestUpdateError)
  }

  revalidateAdminPaths(tableId)

  return NextResponse.json({
    ok: true,
    orderId: createdOrder.id,
    outCheckId: activeOutCheckId,
    sessionId: activeSessionId,
    message: convertToTable ? 'Request assigned to table.' : 'Request converted to out check.'
  })
}
