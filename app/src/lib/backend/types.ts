import type {
  AdminDashboardData,
  AdminMenuCategory,
  AdminMenuItem,
  AdminOrder,
  AdminOverviewData,
  AdminPurchase,
  AdminPurchaseItem,
  AdminPurchasesData,
  AdminTabAccount,
  AdminTabDetailData,
  AdminTabPayment,
  AdminTableOption,
  AdminTabsData,
  AdminVendor
} from '@/lib/admin-data'
import type { AdminAuthContext } from '@/lib/admin-auth'
import type { Database } from '@/lib/database.types'
import type { SchemaReadinessReport } from '@/lib/schema-readiness'
import type { TableOrderIdentity } from '@/lib/table-session'
import type {
  CafeAccount,
  CafeSettings,
  PublicReceiptSettings,
  AdminProfileUpdateRequest,
  UpdateCafeSettingsRequest
} from '@cafepos/backend-contract'
import type {
  AdminMenuCategory as ManagedMenuCategory,
  AdminMenuItem as ManagedMenuItem,
  AdminStaffMember,
  MenuCategoryOrderRequest,
  MenuCategoryRequest,
  MenuCategoryStatusRequest,
  MenuItemAvailabilityRequest,
  MenuItemOrderRequest,
  MenuItemRequest,
  AdminTable as ManagedTable,
  TableRequest,
  TableStatusRequest,
  StaffInviteRequest,
  StaffCreateRequest,
  StaffRoleRequest,
  StaffStatusRequest
} from '@cafepos/backend-contract'

export type DashboardRangeInput = {
  fromTimestamp?: number | string | null
  toTimestamp?: number | string | null
  timezone?: string
}

export type GetAdminAuthContextOptions = {
  persistRefreshedSession?: boolean
  clearInvalidSession?: boolean
}

export type VerifyAdminSessionInput = {
  accessToken: string
  refreshToken: string
}

export type VerifyAdminSessionResult =
  | {
      ok: true
    }
  | BackendMutationError

export type AdminBackend = {
  getOverview(): Promise<AdminOverviewData>
  getDashboard(input?: DashboardRangeInput): Promise<AdminDashboardData>
  getSchemaReadinessReport(): Promise<SchemaReadinessReport>
}

export type CafeSettingsBackend = {
  getAccount(): Promise<CafeAccount>
  getSettings(): Promise<CafeSettings>
  updateSettings(input: UpdateCafeSettingsRequest): Promise<UpdateCafeSettingsResult>
}

export type UpdateCafeSettingsResult =
  | {
      ok: true
      settings: CafeSettings
    }
  | BackendMutationError

export type AuthBackend = {
  getAdminContext(options?: GetAdminAuthContextOptions): Promise<AdminAuthContext | null>
  requireAdmin(): Promise<AdminAuthContext>
  updateProfile(input: AdminProfileUpdateRequest): Promise<UpdateAdminProfileResult>
  verifySession(input: VerifyAdminSessionInput): Promise<VerifyAdminSessionResult>
}

export type UpdateAdminProfileResult =
  | {
      ok: true
      auth: AdminAuthContext
    }
  | BackendMutationError

export type MenuBackend = {
  getCategories(): Promise<AdminMenuCategory[]>
  getItems(): Promise<AdminMenuItem[]>
  getTables(): Promise<AdminTableOption[]>
  getManagedTables(): Promise<ManagedTable[]>
  createTable(input: TableRequest): Promise<TableMutationResult>
  updateTable(input: UpdateManagedTableInput): Promise<TableMutationResult>
  updateTableStatus(input: UpdateManagedTableStatusInput): Promise<TableMutationResult>
  getManagedCategories(): Promise<ManagedMenuCategory[]>
  createCategory(input: MenuCategoryRequest): Promise<MenuCategoryMutationResult>
  updateCategory(input: UpdateMenuCategoryInput): Promise<MenuCategoryMutationResult>
  updateCategoryOrder(input: MenuCategoryOrderRequest): Promise<MenuCategoryOrderMutationResult>
  updateCategoryStatus(input: UpdateMenuCategoryStatusInput): Promise<MenuCategoryMutationResult>
  getManagedItems(): Promise<ManagedMenuItem[]>
  createItem(input: MenuItemRequest): Promise<MenuItemMutationResult>
  updateItem(input: UpdateMenuItemInput): Promise<MenuItemMutationResult>
  updateItemAvailability(input: UpdateMenuItemAvailabilityInput): Promise<MenuItemMutationResult>
  updateItemOrder(input: MenuItemOrderRequest): Promise<MenuItemOrderMutationResult>
}

export type UpdateMenuCategoryInput = MenuCategoryRequest & {
  categoryId: string
}

export type UpdateMenuCategoryStatusInput = MenuCategoryStatusRequest & {
  categoryId: string
}

export type MenuCategoryMutationResult =
  | {
      ok: true
      category: ManagedMenuCategory
    }
  | BackendMutationError

export type MenuCategoryOrderMutationResult =
  | {
      ok: true
    }
  | BackendMutationError

export type MenuItemOrderMutationResult =
  | {
      ok: true
    }
  | BackendMutationError

export type UpdateMenuItemInput = MenuItemRequest & {
  itemId: string
}

export type UpdateMenuItemAvailabilityInput = MenuItemAvailabilityRequest & {
  itemId: string
}

export type MenuItemMutationResult =
  | {
      ok: true
      item: ManagedMenuItem
    }
  | BackendMutationError

export type UpdateManagedTableInput = TableRequest & {
  tableId: string
}

export type UpdateManagedTableStatusInput = TableStatusRequest & {
  tableId: string
}

export type TableMutationResult =
  | {
      ok: true
      table: ManagedTable
    }
  | BackendMutationError

export type StaffMembershipMutationResult =
  | {
      ok: true
      staffMember: AdminStaffMember
    }
  | BackendMutationError

export type UpdateStaffRoleInput = StaffRoleRequest & {
  membershipId: string
}

export type UpdateStaffStatusInput = StaffStatusRequest & {
  membershipId: string
}

export type TabsBackend = {
  getTabs(): Promise<AdminTabsData>
  getTabDetail(tabId: string): Promise<AdminTabDetailData | null>
  createTab(input: CreateTabInput): Promise<CreateTabResult>
  addPayment(input: AddTabPaymentInput): Promise<AddTabPaymentResult>
  transferTableSessionToTab(input: TransferTableSessionToTabInput): Promise<TransferToTabResult>
}

export type PurchasesBackend = {
  getVendors(): Promise<AdminVendor[]>
  getPurchaseItems(): Promise<AdminPurchaseItem[]>
  getPurchases(limit?: number): Promise<AdminPurchase[]>
  getPurchasesData(input?: PurchasesDataInput): Promise<AdminPurchasesData>
  createVendor(input: CreateVendorInput): Promise<VendorMutationResult>
  updateVendorStatus(input: UpdateVendorStatusInput): Promise<VendorMutationResult>
  createPurchaseItem(input: CreatePurchaseItemInput): Promise<PurchaseItemMutationResult>
  updatePurchaseItemStatus(
    input: UpdatePurchaseItemStatusInput
  ): Promise<PurchaseItemMutationResult>
  createPurchase(input: CreatePurchaseInput): Promise<PurchaseMutationResult>
  updatePurchase(input: UpdatePurchaseInput): Promise<PurchaseMutationResult>
  deletePurchase(input: DeletePurchaseInput): Promise<PurchaseMutationResult>
}

export type PurchasesDataInput = {
  page?: number
  pageSize?: number
}

export type StaffBackend = {
  getStaff(): Promise<AdminStaffMember[]>
  createStaff(input: StaffCreateRequest): Promise<StaffMembershipMutationResult>
  inviteStaff(input: StaffInviteRequest): Promise<StaffMembershipMutationResult>
  updateRole(input: UpdateStaffRoleInput): Promise<StaffMembershipMutationResult>
  updateStatus(input: UpdateStaffStatusInput): Promise<StaffMembershipMutationResult>
}

export type RequestedTableOrderItem = {
  itemId: string
  quantity: number
  portion: 'half' | 'full' | null
}

export type RequestedAdminOrderItem = RequestedTableOrderItem

export type RequestedAdminCustomOrderItem = {
  name: string
  unitPriceCents: number
  quantity: number
}

export type CreateAdminOrderInput = {
  orderType: 'table' | 'out'
  tableId?: string
  outCheckId?: string
  customerName: string
  customerPhone: string
  items: RequestedAdminOrderItem[]
  customItems: RequestedAdminCustomOrderItem[]
  note: string | null
}

export type CreateAdminOrderResult =
  | {
      ok: true
      outCheckId: string | null
      createdSession: boolean
      createdOutCheck: boolean
      revalidateTableId: string | null
    }
  | BackendMutationError

export type CreateOrRefreshTableSessionInput = {
  tableId: string
  cafeSlug: string
  currentSessionId?: string
  orderIdentity: TableOrderIdentity
  providedPin?: string
  now?: string
  generateSessionPin: () => string
}

export type CreateOrRefreshTableSessionResult =
  | {
      ok: true
      sessionId: string
      outcome: 'created' | 'refreshed_current' | 'verified_existing'
    }
  | {
      ok: false
      message: string
    }

export type PlaceTableOrderInput = {
  tableId: string
  cafeSlug: string
  currentSessionId?: string
  storedIdentity: TableOrderIdentity | null
  requestedItems: RequestedTableOrderItem[]
  note: string
}

export type PlaceTableOrderResult =
  | {
      ok: true
      orderId: string
      orderIdentity: TableOrderIdentity
    }
  | {
      ok: false
      message: string
    }

export type CreateTableServiceRequestInput = {
  tableId: string
  cafeSlug: string
  currentSessionId?: string
  requestType: 'payment' | 'assistance'
  note: string
}

export type CreateTableServiceRequestResult =
  | {
      ok: true
    }
  | {
      ok: false
      message: string
    }

export type RestoreTableSessionInput = {
  tableId: string
  cafeSlug: string
  sessionId: string
}

export type RestoreTableSessionResult =
  | {
      ok: true
      session: {
        id: string
        guest_name: string
        guest_phone: string | null
      }
    }
  | BackendMutationError

export type TableOrderingPageOrder = {
  id: string
  created_at: string
  status: string
  note: string | null
  total_cents: number
  ordered_by_name: string
  ordered_by_phone: string | null
  order_items: Array<{
    item_name: string
    quantity: number
    line_total_cents: number
  }> | null
}

export type TableOrderingPageData = {
  table: Pick<Database['public']['Tables']['tables']['Row'], 'id' | 'label' | 'is_active'> | null
  activeSession:
    | Pick<
        Database['public']['Tables']['table_sessions']['Row'],
        'id' | 'guest_name' | 'guest_phone' | 'last_active_at' | 'session_pin' | 'status'
      >
    | null
  categories: Array<
    Pick<
      Database['public']['Tables']['menu_categories']['Row'],
      'id' | 'name' | 'sort_order' | 'created_at'
    >
  >
  items: Array<
    Pick<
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
      | 'is_available'
      | 'sort_order'
      | 'created_at'
      | 'updated_at'
    >
  >
  receiptSettings: PublicReceiptSettings | null
  orders: TableOrderingPageOrder[] | null
  ordersErrorMessage: string | null
  accessibleSessionId: string | null
  hasError: boolean
}

export type GetTableOrderingPageDataInput = {
  tableId: string
  cafeSlug: string
  currentSessionId?: string
  isAdminPreview: boolean
}

export type OrderStatus = Database['public']['Tables']['orders']['Row']['status']
export type OrderItemMutationAction = 'decrement' | 'remove'

export type BackendMutationError = {
  ok: false
  status: number
  code: string
  message: string
  context?: string
  cause?: unknown
}

export type UpdateOrderStatusInput = {
  tableId?: string | null
  orderId: string
  nextStatus: OrderStatus
  now?: string
}

export type UpdateOrderStatusResult =
  | {
      ok: true
    }
  | BackendMutationError

export type UpdateOrderItemInput = {
  orderId: string
  itemId: string
  action: OrderItemMutationAction
  now?: string
}

export type UpdateOrderItemResult =
  | {
      ok: true
      tableId: string | null
      message: string
    }
  | BackendMutationError

export type ClearTableSessionInput = {
  tableId: string
  sessionId: string
  now?: string
}

export type ClearTableSessionResult =
  | {
      ok: true
    }
  | BackendMutationError

export type CloseOutCheckInput = {
  outCheckId: string
}

export type CloseOutCheckResult =
  | {
      ok: true
    }
  | BackendMutationError

export type GetOutCheckReceiptInput = {
  outCheckId: string
}

export type GetOutCheckReceiptResult =
  | {
      ok: true
      guestName: string
      orders: AdminOrder[]
    }
  | BackendMutationError

export type TransferOutCheckToTabInput = {
  outCheckId: string
  tabAccountId: string
}

export type TransferTableSessionToTabInput = {
  tableId: string
  sessionId: string
  tabAccountId: string
}

export type TransferToTabResult =
  | {
      ok: true
    }
  | BackendMutationError

export type CreateTabInput = {
  name: string
  phone: string
}

export type CreateTabResult =
  | {
      ok: true
      tab: Pick<AdminTabAccount, 'id' | 'name' | 'phone' | 'is_active' | 'created_at' | 'updated_at'>
    }
  | BackendMutationError

export type AddTabPaymentInput = {
  tabId: string
  amountCents: number
}

export type AddTabPaymentResult =
  | {
      ok: true
      payment: Pick<AdminTabPayment, 'id' | 'tab_account_id' | 'amount_cents' | 'created_at'>
    }
  | BackendMutationError

export type CreateVendorInput = {
  name: string
  phone: string | null
  address: string | null
  notes: string | null
}

export type UpdateVendorStatusInput = {
  vendorId: string
  isActive: boolean
}

export type VendorMutationResult =
  | {
      ok: true
      vendor: AdminVendor
    }
  | BackendMutationError

export type CreatePurchaseItemInput = {
  name: string
}

export type UpdatePurchaseItemStatusInput = {
  itemId: string
  isActive: boolean
}

export type PurchaseItemMutationResult =
  | {
      ok: true
      purchaseItem: AdminPurchaseItem
    }
  | BackendMutationError

export type NormalizedPurchaseLineInput = {
  purchase_item_id: string
  item_name: string
  quantity: number
  unit: Database['public']['Tables']['purchase_lines']['Row']['unit']
  unit_price_cents: number
  line_total_cents: number
}

export type NormalizedPurchaseInput = {
  purchase: {
    vendor_id: string
    purchase_date: string
    invoice_number: string | null
    payment_status: Database['public']['Tables']['purchases']['Row']['payment_status']
    payment_method: Database['public']['Tables']['purchases']['Row']['payment_method']
    notes: string | null
    subtotal_cents: number
    tax_cents: number
    discount_cents: number
    total_cents: number
  }
  lines: NormalizedPurchaseLineInput[]
}

export type CreatePurchaseInput = {
  payload: NormalizedPurchaseInput
}

export type UpdatePurchaseInput = {
  purchaseId: string
  payload: NormalizedPurchaseInput
}

export type DeletePurchaseInput = {
  purchaseId: string
}

export type PurchaseMutationResult =
  | {
      ok: true
      purchaseId: string
    }
  | BackendMutationError

export type OrdersBackend = {
  createAdminOrder(input: CreateAdminOrderInput): Promise<CreateAdminOrderResult>
  placeTableOrder(input: PlaceTableOrderInput): Promise<PlaceTableOrderResult>
  updateStatus(input: UpdateOrderStatusInput): Promise<UpdateOrderStatusResult>
  updateItem(input: UpdateOrderItemInput): Promise<UpdateOrderItemResult>
}

export type TableSessionsBackend = {
  resolveGlobalTableQr(token: string): Promise<{ ok: true; cafeSlug: string; tableId: string; isActive: boolean }>
  resolveTableCode(input: { cafeSlug: string; code: string }): Promise<{ ok: true; table: { id: string; label: string; isActive: boolean } }>
  createOrRefreshSession(
    input: CreateOrRefreshTableSessionInput
  ): Promise<CreateOrRefreshTableSessionResult>
  createServiceRequest(
    input: CreateTableServiceRequestInput
  ): Promise<CreateTableServiceRequestResult>
  restoreSession(input: RestoreTableSessionInput): Promise<RestoreTableSessionResult>
  clearSession(input: ClearTableSessionInput): Promise<ClearTableSessionResult>
  getOrderingPageData(input: GetTableOrderingPageDataInput): Promise<TableOrderingPageData>
}

export type OutChecksBackend = {
  getReceipt(input: GetOutCheckReceiptInput): Promise<GetOutCheckReceiptResult>
  closeOutCheck(input: CloseOutCheckInput): Promise<CloseOutCheckResult>
  transferOutCheckToTab(input: TransferOutCheckToTabInput): Promise<TransferToTabResult>
}

export type Backend = {
  admin: AdminBackend
  auth: AuthBackend
  cafeSettings: CafeSettingsBackend
  orders: OrdersBackend
  tableSessions: TableSessionsBackend
  outChecks: OutChecksBackend
  tabs: TabsBackend
  menu: MenuBackend
  purchases: PurchasesBackend
  staff: StaffBackend
}
