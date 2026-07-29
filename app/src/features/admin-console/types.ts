import type {
  AdminMenuCategory,
  AdminMenuItem,
  AdminOrder,
  AdminTableOption
} from '@/lib/admin-data'
import type { ReceiptSettings } from '@/lib/receipt-print'

export type AdminConsoleProps = {
  activeCafeSlug?: string
  businessTimezone?: string
  menuCategories: AdminMenuCategory[]
  menuItems: AdminMenuItem[]
  mode?: 'orders' | 'tables'
  receiptSettings?: ReceiptSettings | null
  tables: AdminTableOption[]
}

export type FlashState = {
  tone: 'success' | 'error'
  message: string
}

export type OrderType = 'table' | 'out'
export type OrderStatus = AdminOrder['status']
export type OrderItemMutationAction = 'decrement' | 'remove'
export type DiscountMode = 'percentage' | 'amount'
export type Portion = 'half' | 'full'

export type CustomOrderItemDraft = {
  id: string
  name: string
  unitPriceCents: number
  quantity: number
}

export type SelectedOrderItem = {
  key: string
  itemId: string
  portion: Portion | null
  name: string
  unitPriceCents: number
  quantity: number
}

export type MenuCategorySection = AdminMenuCategory & {
  anchorId: string
}

export type RemoveOrderItemTarget = {
  orderId: string
  itemId: string
  itemName: string
  cancelsOrder: boolean
}

export type ClearTargetSnapshot = {
  tableId: string
  tableLabel: string
  sessionId: string
  guestName: string
  guestPhone: string | null
  orders: AdminOrder[]
}

export type SettlementTarget = {
  kind: 'table' | 'outCheck'
  id: string
  label: string
  guestName: string
  guestPhone: string | null
  orders: AdminOrder[]
}
