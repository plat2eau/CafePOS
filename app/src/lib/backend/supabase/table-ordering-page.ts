import { logApiError } from '@/lib/api-errors'
import type {
  GetTableOrderingPageDataInput,
  TableOrderingPageData
} from '@/lib/backend/types'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function getTableOrderingPageData({
  tableId,
  currentSessionId,
  isAdminPreview
}: GetTableOrderingPageDataInput): Promise<TableOrderingPageData> {
  const supabase = createServerSupabaseClient()

  const [
    { data: table, error: tableError },
    { data: activeSession, error: activeSessionError },
    { data: categories, error: categoriesError },
    { data: items, error: itemsError }
  ] = await Promise.all([
    supabase
      .from('tables')
      .select('id, label, is_active')
      .eq('id', tableId)
      .maybeSingle(),
    supabase
      .from('table_sessions')
      .select('id, guest_name, guest_phone, last_active_at, session_pin, status')
      .eq('table_id', tableId)
      .eq('status', 'active')
      .maybeSingle(),
    supabase
      .from('menu_categories')
      .select('id, name, sort_order, created_at')
      .order('sort_order', { ascending: true }),
    supabase
      .from('menu_items')
      .select('id, category_id, name, description, price_cents, half_price_cents, full_price_cents, is_available, sort_order, created_at, updated_at')
      .eq('is_available', true)
      .order('sort_order', { ascending: true })
  ])

  const hasError = Boolean(tableError || activeSessionError || categoriesError || itemsError)

  if (tableError) logApiError('table.page.loadTable', tableError)
  if (activeSessionError) logApiError('table.page.loadActiveSession', activeSessionError)
  if (categoriesError) logApiError('table.page.loadCategories', categoriesError)
  if (itemsError) logApiError('table.page.loadItems', itemsError)

  const accessibleSessionId = currentSessionId ?? (isAdminPreview ? activeSession?.id ?? null : null)
  const { data: orders, error: ordersError } = accessibleSessionId
    ? await supabase
        .from('orders')
        .select(
          'id, created_at, status, note, total_cents, ordered_by_name, ordered_by_phone, order_items(item_name, quantity, line_total_cents)'
        )
        .eq('table_id', tableId)
        .eq('session_id', accessibleSessionId)
        .order('created_at', { ascending: false })
    : { data: null, error: null }

  if (ordersError) {
    logApiError('table.page.loadOrders', ordersError)
  }

  return {
    table,
    activeSession,
    categories: categories ?? [],
    items: items ?? [],
    orders,
    ordersErrorMessage: ordersError?.message ?? null,
    accessibleSessionId,
    hasError
  }
}
