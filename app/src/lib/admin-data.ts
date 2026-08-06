import type { Database } from '@/lib/database.types'
import type {
  PurchasePaymentMethod,
  PurchasePaymentStatus,
  PurchaseUnit
} from '@/lib/purchase-options'

export type AdminOrderItem = {
  id: string
  menu_item_id: string | null
  item_name: string
  portion: 'half' | 'full' | null
  quantity: number
  unit_price_cents: number
  line_total_cents: number
}

export type AdminOrder = {
  id: string
  table_id: string | null
  out_check_id: string | null
  created_at: string
  status: 'placed' | 'preparing' | 'served' | 'cancelled'
  note: string | null
  total_cents: number
  session_id: string | null
  guest_name: string | null
  ordered_by_name: string
  ordered_by_phone: string
  items: AdminOrderItem[]
}

export type AdminOutCheck = {
  id: string
  customer_name: string
  customer_phone: string | null
  created_at: string
  orders: AdminOrder[]
}

export type AdminServiceRequest = {
  id: string
  table_id: string
  session_id: string
  request_type: 'payment' | 'assistance'
  note: string | null
  status: 'open' | 'resolved'
  created_at: string
  guest_name: string | null
}

export type AdminSession = {
  id: string
  table_id: string
  guest_name: string
  guest_phone: string | null
  last_active_at: string
  session_pin: string
  started_at?: string
  status?: 'active' | 'closed'
}

export type AdminMenuItem = Pick<
  Database['public']['Tables']['menu_items']['Row'],
  | 'id'
  | 'category_id'
  | 'name'
  | 'description'
  | 'diet_type'
  | 'image_url'
  | 'price_cents'
  | 'half_price_cents'
  | 'full_price_cents'
  | 'sort_order'
>

export type AdminMenuCategory = Pick<
  Database['public']['Tables']['menu_categories']['Row'],
  'id' | 'name' | 'sort_order'
>

export type AdminTableOption = Pick<
  Database['public']['Tables']['tables']['Row'],
  'id' | 'label' | 'is_active'
>

export type AdminVendor = Database['public']['Tables']['vendors']['Row']

export type AdminPurchaseItem = Database['public']['Tables']['purchase_items']['Row']

export type AdminPurchaseLine = {
  id: string
  purchase_item_id: string
  item_name: string
  quantity: number
  unit: PurchaseUnit
  unit_price_cents: number
  line_total_cents: number
}

export type AdminPurchase = {
  id: string
  vendor_id: string
  vendor_name: string
  purchase_date: string
  invoice_number: string | null
  payment_status: PurchasePaymentStatus
  payment_method: PurchasePaymentMethod | null
  notes: string | null
  subtotal_cents: number
  tax_cents: number
  discount_cents: number
  total_cents: number
  created_at: string
  updated_at: string
  lines: AdminPurchaseLine[]
}

export type AdminPagePagination = {
  page: number
  pageSize: number
  total: number
  pageCount: number
}

export type AdminTabAccount = Database['public']['Tables']['tab_accounts']['Row']

export type AdminTabPayment = Database['public']['Tables']['tab_payments']['Row']

export type AdminTabCharge = Database['public']['Tables']['tab_charges']['Row'] & {
  source_label: string
}

export type AdminTabSummary = AdminTabAccount & {
  due_cents: number
  total_orders: number
  charge_cents: number
  payment_cents: number
  last_payment_cents: number | null
  last_payment_at: string | null
}

export type AdminTabsData = {
  generatedAt: string
  tabs: AdminTabSummary[]
}

export type AdminTabDetailData = {
  generatedAt: string
  tab: AdminTabSummary
  charges: AdminTabCharge[]
  payments: AdminTabPayment[]
}

export type AdminPurchasesData = {
  generatedAt: string
  vendors: AdminVendor[]
  purchaseItems: AdminPurchaseItem[]
  purchases: AdminPurchase[]
  pagination: AdminPagePagination
}

export type AdminOverviewData = {
  generatedAt: string
  sessions: AdminSession[]
  outChecks: AdminOutCheck[]
  orders: AdminOrder[]
  serviceRequests: AdminServiceRequest[]
}

export type AdminDashboardRange = {
  timezone: string
  fromDate: string
  toDate: string
  fromTimestamp: number
  toTimestamp: number
  startAt: string
  endAt: string
  label: string
  isFallback: boolean
}

export type AdminDashboardStatusBreakdown = Record<AdminOrder['status'], number>

export type AdminDashboardTopItem = {
  itemName: string
  quantity: number
  revenueCents: number
}

export type AdminDashboardOrderItem = {
  itemName: string
  portion: 'half' | 'full' | null
  quantity: number
  lineTotalCents: number
}

export type AdminDashboardOrderDetail = {
  id: string
  sessionId: string | null
  outCheckId: string | null
  tableId: string | null
  tableLabel: string | null
  createdAt: string
  status: AdminOrder['status']
  note: string | null
  totalCents: number
  orderedByName: string
  orderedByPhone: string
  guestName: string | null
  guestPhone: string | null
  sessionStartedAt: string | null
  outCheckCustomerName: string | null
  outCheckCustomerPhone: string | null
  outCheckCreatedAt: string | null
  items: AdminDashboardOrderItem[]
}

export type AdminDashboardTrendGranularity = 'hour' | 'day'

export type AdminDashboardTrendPoint = {
  key: string
  label: string
  revenueCents: number
  orderCount: number
}

export type AdminDashboardData = {
  range: AdminDashboardRange
  generatedAt: string
  kpis: {
    salesCents: number
    orderCount: number
    averageOrderValueCents: number
    activeTablesNow: number
  }
  salesMix: {
    tableSalesCents: number
    outOrderSalesCents: number
    tableOrderCount: number
    outOrderCount: number
    statusBreakdown: AdminDashboardStatusBreakdown
    cancelledOrderCount: number
    cancelledValueCents: number
  }
  topItemsByQuantity: AdminDashboardTopItem[]
  topItemsByRevenue: AdminDashboardTopItem[]
  trendGranularity: AdminDashboardTrendGranularity
  salesTrend: Array<Pick<AdminDashboardTrendPoint, 'key' | 'label' | 'revenueCents'>>
  orderTrend: Array<Pick<AdminDashboardTrendPoint, 'key' | 'label' | 'orderCount'>>
  orders: AdminDashboardOrderDetail[]
  opsSnapshot: {
    openServiceRequests: number
    oldestOpenRequestMinutes: number | null
    occupiedTables: number
    longestOpenTableSession:
      | {
          tableId: string
          guestName: string
          durationMinutes: number
          startedAt: string
        }
      | null
  }
}
