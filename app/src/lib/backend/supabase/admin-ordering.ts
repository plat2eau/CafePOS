import { logApiError } from '@/lib/api-errors'
import { mutationError } from '@/lib/backend/supabase/admin-live-ordering'
import type {
  CreateAdminOrderInput,
  CreateAdminOrderResult
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

function isMissingOutChecksSchema(errorMessage: string) {
  return (
    errorMessage.includes('out_checks') ||
    errorMessage.includes('out_check_id') ||
    errorMessage.includes('orders_exactly_one_workflow_chk')
  )
}

export async function createAdminOrder(
  input: CreateAdminOrderInput
): Promise<CreateAdminOrderResult> {
  const supabase = createServerSupabaseClient()
  let activeSessionId: string | null = null
  let createdSession = false
  let activeOutCheckId: string | null = null
  let createdOutCheck = false
  let outCheckCustomerName = input.customerName
  let outCheckCustomerPhone = input.customerPhone

  if (input.orderType === 'table') {
    const tableIdForOrder = input.tableId as string

    const { data: table, error: tableError } = await supabase
      .from('tables')
      .select('id, is_active')
      .eq('id', tableIdForOrder)
      .maybeSingle()

    if (tableError || !table) {
      return mutationError('That table could not be found.', 404, {
        code: 'table_not_found',
        context: 'admin.orders.post.table',
        cause: tableError
      })
    }

    if (!table.is_active) {
      return mutationError('That table is inactive right now.', 400, {
        code: 'table_inactive'
      })
    }

    const { data: existingActiveSession, error: sessionError } = await supabase
      .from('table_sessions')
      .select('id')
      .eq('table_id', tableIdForOrder)
      .eq('status', 'active')
      .maybeSingle()

    if (sessionError) {
      return mutationError('Could not load the current table session.', 500, {
        code: 'table_session_load_failed',
        context: 'admin.orders.post.activeSession',
        cause: sessionError
      })
    }

    activeSessionId = existingActiveSession?.id ?? null

    if (!activeSessionId) {
      const now = new Date().toISOString()
      const { data: createdSessionData, error: createSessionError } = await supabase
        .from('table_sessions')
        .insert({
          table_id: tableIdForOrder,
          guest_name: 'Guest',
          guest_phone: null,
          last_active_at: now
        })
        .select('id')
        .single()

      if (createSessionError || !createdSessionData) {
        const createSessionErrorMessage = createSessionError?.message?.toLowerCase() ?? ''

        if (createSessionErrorMessage.includes('guest_phone')) {
          return mutationError(
            'The database still requires table_sessions.guest_phone. Apply migration 0006_make_guest_phone_nullable.sql and try again.',
            500,
            {
              code: 'database_migration_required',
              context: 'admin.orders.post.createSession',
              cause: createSessionError
            }
          )
        }

        logApiError('admin.orders.post.createSession', createSessionError)

        const { data: recoveredSession, error: recoverSessionError } = await supabase
          .from('table_sessions')
          .select('id')
          .eq('table_id', tableIdForOrder)
          .eq('status', 'active')
          .maybeSingle()

        if (recoverSessionError || !recoveredSession) {
          return mutationError('Could not start a guest session for that table.', 500, {
            code: 'table_session_create_failed',
            context: 'admin.orders.post.recoverSession',
            cause: recoverSessionError
          })
        }

        activeSessionId = recoveredSession.id
      } else {
        activeSessionId = createdSessionData.id
        createdSession = true
      }
    }
  }

  if (input.orderType === 'out' && input.outCheckId) {
    const { data: outCheck, error: outCheckError } = await supabase
      .from('out_checks')
      .select('id, customer_name, customer_phone, status')
      .eq('id', input.outCheckId)
      .maybeSingle()

    if (outCheckError || !outCheck) {
      return mutationError('That out check could not be found.', 404, {
        code: 'out_check_not_found',
        context: 'admin.orders.post.outCheck',
        cause: outCheckError
      })
    }

    if (outCheck.status !== 'open') {
      return mutationError('That out check is already closed.', 400, {
        code: 'out_check_closed'
      })
    }

    activeOutCheckId = outCheck.id
    outCheckCustomerName = outCheck.customer_name
    outCheckCustomerPhone = outCheck.customer_phone ?? ''
  }

  let totalCents = 0

  try {
    const normalizedOrderItems: Array<{
      menu_item_id: string | null
      item_name: string
      unit_price_cents: number
      quantity: number
      line_total_cents: number
      portion: 'half' | 'full' | null
    }> = []

    const uniqueItemIds = Array.from(new Set(input.items.map((item) => item.itemId)))
    const menuItemMap = new Map<
      string,
      {
        id: string
        name: string
        price_cents: number
        half_price_cents: number | null
        full_price_cents: number | null
        is_available: boolean
      }
    >()

    if (uniqueItemIds.length > 0) {
      const { data: menuItems, error: menuItemsError } = await supabase
        .from('menu_items')
        .select('id, name, price_cents, half_price_cents, full_price_cents, is_available')
        .in('id', uniqueItemIds)

      if (menuItemsError || !menuItems) {
        return mutationError('Could not validate the selected menu items.', 500, {
          code: 'menu_item_validation_failed',
          context: 'admin.orders.post.menuItems',
          cause: menuItemsError
        })
      }

      for (const item of menuItems) {
        menuItemMap.set(item.id, item)
      }
    }

    for (const requestedItem of input.items) {
      const menuItem = menuItemMap.get(requestedItem.itemId)

      if (!menuItem || !menuItem.is_available) {
        throw new Error('Invalid menu item.')
      }

      const portionEnabled =
        (menuItem.half_price_cents ?? 0) > 0 && (menuItem.full_price_cents ?? 0) > 0
      let portion = requestedItem.portion

      if (portion && !portionEnabled) {
        throw new Error('Invalid portion selection.')
      }

      if (!portion && portionEnabled) {
        portion = 'full'
      }

      const unitPriceCents =
        portion === 'half'
          ? menuItem.half_price_cents
          : portion === 'full'
            ? menuItem.full_price_cents
            : menuItem.price_cents

      if (typeof unitPriceCents !== 'number' || !Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
        throw new Error('Invalid menu item price.')
      }

      const lineTotalCents = unitPriceCents * requestedItem.quantity
      totalCents += lineTotalCents

      normalizedOrderItems.push({
        menu_item_id: menuItem.id,
        portion,
        item_name: portion ? `${menuItem.name} (${portion === 'half' ? 'Half' : 'Full'})` : menuItem.name,
        unit_price_cents: unitPriceCents,
        quantity: requestedItem.quantity,
        line_total_cents: lineTotalCents
      })
    }

    for (const customItem of input.customItems) {
      const lineTotalCents = customItem.unitPriceCents * customItem.quantity
      totalCents += lineTotalCents

      normalizedOrderItems.push({
        menu_item_id: null,
        portion: null,
        item_name: customItem.name,
        unit_price_cents: customItem.unitPriceCents,
        quantity: customItem.quantity,
        line_total_cents: lineTotalCents
      })
    }

    if (input.orderType === 'out' && !activeOutCheckId) {
      const { data: outCheck, error: outCheckError } = await supabase
        .from('out_checks')
        .insert({
          customer_name: outCheckCustomerName,
          customer_phone: outCheckCustomerPhone || null
        })
        .select('id')
        .single()

      if (outCheckError || !outCheck) {
        const outCheckErrorMessage = outCheckError?.message?.toLowerCase() ?? ''

        if (isMissingOutChecksSchema(outCheckErrorMessage)) {
          return mutationError(
            'The database is missing the out-check schema. Apply migration 0012_add_out_checks.sql and try again.',
            500,
            {
              code: 'database_migration_required',
              context: 'admin.orders.post.createOutCheck',
              cause: outCheckError
            }
          )
        }

        return mutationError('Could not create the out check.', 500, {
          code: 'out_check_create_failed',
          context: 'admin.orders.post.createOutCheck',
          cause: outCheckError
        })
      }

      activeOutCheckId = outCheck.id
      createdOutCheck = true
    }

    const { data: createdOrder, error: orderError } = await supabase
      .from('orders')
      .insert({
        order_type: input.orderType,
        session_id: input.orderType === 'table' ? activeSessionId : null,
        table_id: input.orderType === 'table' ? input.tableId : null,
        out_check_id: input.orderType === 'out' ? activeOutCheckId : null,
        ordered_by_name: input.orderType === 'table' ? 'Admin' : outCheckCustomerName,
        ordered_by_phone: input.orderType === 'table' ? '' : outCheckCustomerPhone,
        note: input.note,
        total_cents: totalCents
      })
      .select(
        'id, table_id, out_check_id, created_at, status, note, total_cents, session_id, ordered_by_name, ordered_by_phone'
      )
      .single()

    if (orderError || !createdOrder) {
      if (createdOutCheck && activeOutCheckId) {
        await supabase.from('out_checks').delete().eq('id', activeOutCheckId)
      }

      const orderErrorMessage = orderError?.message?.toLowerCase() ?? ''

      if (input.orderType === 'out' && isMissingOutChecksSchema(orderErrorMessage)) {
        return mutationError(
          'The database is missing the out-check schema. Apply migration 0012_add_out_checks.sql and try again.',
          500,
          {
            code: 'database_migration_required',
            context: 'admin.orders.post.createOrder',
            cause: orderError
          }
        )
      }

      if (
        input.orderType === 'out' &&
        (orderErrorMessage.includes('table_id') || orderErrorMessage.includes('session_id'))
      ) {
        return mutationError(
          'The database still requires orders.table_id and orders.session_id. Apply migration 0007_make_orders_table_optional.sql and try again.',
          500,
          {
            code: 'database_migration_required',
            context: 'admin.orders.post.createOrder',
            cause: orderError
          }
        )
      }

      return mutationError('Could not create the order.', 500, {
        code: 'order_create_failed',
        context: 'admin.orders.post.createOrder',
        cause: orderError
      })
    }

    const { error: orderItemsError } = await supabase.from('order_items').insert(
      normalizedOrderItems.map((item) => ({
        order_id: createdOrder.id,
        ...item
      }))
    )

    if (orderItemsError) {
      const { error: cleanupError } = await supabase.from('orders').delete().eq('id', createdOrder.id)
      if (cleanupError) {
        logApiError('admin.orders.post.cleanupOrderAfterItemsFailure', cleanupError)
      }

      if (createdOutCheck && activeOutCheckId) {
        await supabase.from('out_checks').delete().eq('id', activeOutCheckId)
      }

      return mutationError('Could not save the order items.', 500, {
        code: 'order_items_create_failed',
        context: 'admin.orders.post.createOrderItems',
        cause: orderItemsError
      })
    }
  } catch (error) {
    if (createdOutCheck && activeOutCheckId) {
      await supabase.from('out_checks').delete().eq('id', activeOutCheckId)
    }

    return mutationError('One or more selected items are unavailable.', 400, {
      code: 'order_item_unavailable',
      context: 'admin.orders.post.normalizeItems',
      cause: error
    })
  }

  if (input.orderType === 'table' && activeSessionId) {
    const { error: touchSessionError } = await supabase
      .from('table_sessions')
      .update({
        last_active_at: new Date().toISOString()
      })
      .eq('id', activeSessionId)

    if (touchSessionError) {
      logApiError('admin.orders.post.touchSession', touchSessionError)
    }
  }

  return {
    ok: true,
    outCheckId: activeOutCheckId,
    createdSession,
    createdOutCheck,
    revalidateTableId: input.orderType === 'table' ? input.tableId ?? null : null
  }
}
