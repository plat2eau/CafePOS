import { publicMenuResponseSchema } from '@cafepos/backend-contract'
import { globalTableQrResponseSchema, tableResolutionResponseSchema } from '@cafepos/backend-contract'
import {
  adminLoginResponseSchema,
  adminLogoutResponseSchema,
  adminProfileUpdateResponseSchema,
  adminRefreshSessionResponseSchema,
  addTabPaymentResponseSchema,
  adminVerifySessionResponseSchema,
  cafeAccountResponseSchema,
  cafeSettingsResponseSchema,
  adminTabDetailDataSchema,
  adminTabsDataSchema,
  createTabResponseSchema,
  createOrRefreshTableSessionResponseSchema,
  createTableServiceRequestResponseSchema,
  liveTicketResponseSchema,
  adminMenuCategoriesResponseSchema,
  adminMenuItemsResponseSchema,
  adminTablesResponseSchema,
  adminStaffMembersResponseSchema,
  menuCategoryMutationResponseSchema,
  menuItemMutationResponseSchema,
  mutationOkResponseSchema,
  outCheckReceiptResponseSchema,
  placeTableOrderResponseSchema,
  restoreTableSessionResponseSchema,
  serviceErrorResponseSchema,
  tableOrderingPageDataSchema,
  tableMutationResponseSchema,
  staffMembershipMutationResponseSchema,
  type CreateOrRefreshTableSessionRequest,
  type CreateOrRefreshTableSessionResponse,
  type CreateTableServiceRequest,
  type CreateTableServiceRequestResponse,
  type AdminLoginRequest,
  type AdminLoginResponse,
  type AdminLogoutRequest,
  type AdminLogoutResponse,
  type AdminProfileUpdateRequest,
  type AdminProfileUpdateResponse,
  type AdminRefreshSessionRequest,
  type AdminRefreshSessionResponse,
  type AdminVerifySessionResponse,
  type CafeSettingsResponse,
  type CafeAccountResponse,
  type AddTabPaymentResponse,
  type AdminTabDetailData,
  type AdminTabsData,
  type CreateTabResponse,
  type HealthResponse,
  type LiveTicketResponse,
  type AdminMenuCategoriesResponse,
  type AdminMenuItemsResponse,
  type AdminTablesResponse,
  type AdminStaffMembersResponse,
  type MenuCategoryMutationResponse,
  type MenuCategoryOrderRequest,
  type MenuCategoryRequest,
  type MenuCategoryStatusRequest,
  type MenuItemAvailabilityRequest,
  type MenuItemOrderRequest,
  type MenuItemMutationResponse,
  type MenuItemRequest,
  type MutationOkResponse,
  type OutCheckReceiptResponse,
  type PlaceTableOrderRequest,
  type PlaceTableOrderResponse,
  type ReadinessResponse,
  type RestoreTableSessionRequest,
  type RestoreTableSessionResponse,
  type TableOrderingPageData,
  type TableMutationResponse,
  type StaffCreateRequest,
  type StaffInviteRequest,
  type StaffMembershipMutationResponse,
  type StaffRoleRequest,
  type StaffStatusRequest,
  type TableRequest,
  type TableStatusRequest,
  type UpdateCafeSettingsRequest
} from '@cafepos/backend-contract'
import { z } from 'zod'
import { BackendHttpError, type HttpClientOptions, type RequestOptions } from './types'

export { BackendHttpError } from './types'

const getGuestTenantPrefix = (cafeSlug: string) => `/c/${encodeURIComponent(cafeSlug)}`
type CafeHeaderOptions = { cafeId?: string }
export class BackendHttpClient {
  private readonly baseUrl: URL; private readonly timeoutMs: number

  constructor(options: HttpClientOptions) {
    this.baseUrl = new URL(options.baseUrl)
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  async getHealth(): Promise<HealthResponse> {
    const { healthResponseSchema } = await import('@cafepos/backend-contract')

    return this.request('/health', {
      schema: healthResponseSchema
    })
  }

  async getReadiness(): Promise<ReadinessResponse> {
    const { readinessResponseSchema } = await import('@cafepos/backend-contract')

    return this.request('/ready', {
      schema: readinessResponseSchema
    })
  }

  async loginAdmin(input: AdminLoginRequest): Promise<AdminLoginResponse> {
    return this.request('/auth/admin/login', {
      method: 'POST',
      body: input,
      schema: adminLoginResponseSchema
    })
  }

  async getAdminContext(accessToken: string): Promise<AdminVerifySessionResponse> {
    return this.request('/auth/admin/me', {
      accessToken,
      schema: adminVerifySessionResponseSchema
    })
  }

  async refreshAdminSession(
    input: AdminRefreshSessionRequest
  ): Promise<AdminRefreshSessionResponse> {
    return this.request('/auth/admin/refresh', {
      method: 'POST',
      body: input,
      schema: adminRefreshSessionResponseSchema
    })
  }

  async logoutAdmin(input: AdminLogoutRequest): Promise<AdminLogoutResponse> {
    return this.request('/auth/admin/logout', {
      method: 'POST',
      body: input,
      schema: adminLogoutResponseSchema
    })
  }

  async updateAdminProfile(
    accessToken: string,
    input: AdminProfileUpdateRequest
  ): Promise<AdminProfileUpdateResponse> {
    return this.request('/auth/admin/profile', {
      accessToken,
      method: 'PATCH',
      body: input,
      schema: adminProfileUpdateResponseSchema
    })
  }

  async createAdminLiveTicket(
    accessToken: string,
    input: { cafeId?: string } = {}
  ): Promise<LiveTicketResponse> {
    return this.request('/live/admin-ticket', {
      accessToken,
      cafeId: input.cafeId,
      method: 'POST',
      schema: liveTicketResponseSchema
    })
  }

  async createTableLiveTicket(input: {
    accessToken?: string
    cafeId?: string
    sessionId?: string
    tableId: string
  }): Promise<LiveTicketResponse> {
    return this.request(`/live/tables/${encodeURIComponent(input.tableId)}/ticket`, {
      accessToken: input.accessToken,
      cafeId: input.cafeId,
      method: 'POST',
      body: {
        sessionId: input.sessionId
      },
      schema: liveTicketResponseSchema
    })
  }

  async getTableOrderingPageData(input: {
    cafeSlug: string
    currentSessionId?: string
    isAdminPreview: boolean
    tableId: string
  }): Promise<TableOrderingPageData> {
    const params = new URLSearchParams()

    if (input.currentSessionId) {
      params.set('currentSessionId', input.currentSessionId)
    }

    params.set('isAdminPreview', String(input.isAdminPreview))

    return this.request(`${getGuestTenantPrefix(input.cafeSlug)}/tables/${encodeURIComponent(input.tableId)}/ordering-page?${params}`, {
      cache: 'no-store',
      schema: tableOrderingPageDataSchema
    })
  }

  async createOrRefreshTableSession(
    tableId: string,
    input: CreateOrRefreshTableSessionRequest & { cafeSlug: string }
  ): Promise<CreateOrRefreshTableSessionResponse> {
    return this.request(`${getGuestTenantPrefix(input.cafeSlug)}/tables/${encodeURIComponent(tableId)}/sessions`, {
      method: 'POST',
      body: input,
      schema: createOrRefreshTableSessionResponseSchema
    })
  }

  async restoreTableSession(
    tableId: string,
    input: RestoreTableSessionRequest & { cafeSlug: string }
  ): Promise<RestoreTableSessionResponse> {
    return this.request(`${getGuestTenantPrefix(input.cafeSlug)}/tables/${encodeURIComponent(tableId)}/sessions/restore`, {
      method: 'POST',
      body: input,
      schema: restoreTableSessionResponseSchema
    })
  }

  async createTableServiceRequest(
    tableId: string,
    input: CreateTableServiceRequest & { cafeSlug: string }
  ): Promise<CreateTableServiceRequestResponse> {
    return this.request(`${getGuestTenantPrefix(input.cafeSlug)}/tables/${encodeURIComponent(tableId)}/service-requests`, {
      method: 'POST',
      body: input,
      schema: createTableServiceRequestResponseSchema
    })
  }

  async placeTableOrder(input: PlaceTableOrderRequest & { cafeSlug: string }): Promise<PlaceTableOrderResponse> {
    return this.request(`${getGuestTenantPrefix(input.cafeSlug)}/orders/table`, {
      method: 'POST',
      body: input,
      schema: placeTableOrderResponseSchema
    })
  }

  async getAdminOverview(accessToken: string, input: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/overview', {
      accessToken,
      cafeId: input.cafeId,
      schema: z.unknown()
    })
  }

  async getAdminDashboard(
    accessToken: string,
    input?: {
      cafeId?: string
      fromTimestamp?: number | string | null
      timezone?: string
      toTimestamp?: number | string | null
    }
  ): Promise<unknown> {
    const params = new URLSearchParams()

    if (input?.fromTimestamp !== undefined && input.fromTimestamp !== null) {
      params.set('from', String(input.fromTimestamp))
    }

    if (input?.toTimestamp !== undefined && input.toTimestamp !== null) {
      params.set('to', String(input.toTimestamp))
    }

    if (input?.timezone) {
      params.set('timezone', input.timezone)
    }

    return this.request(`/admin/dashboard${params.size > 0 ? `?${params}` : ''}`, {
      accessToken,
      cafeId: input?.cafeId,
      schema: z.unknown()
    })
  }

  async getCafeSettings(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<CafeSettingsResponse> {
    return this.request('/admin/cafe-settings', {
      accessToken,
      cafeId: options.cafeId,
      schema: cafeSettingsResponseSchema
    })
  }

  async getCafeAccount(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<CafeAccountResponse> {
    return this.request('/admin/cafe-account', {
      accessToken,
      cafeId: options.cafeId,
      schema: cafeAccountResponseSchema
    })
  }

  async updateCafeSettings(
    accessToken: string,
    input: UpdateCafeSettingsRequest,
    options: CafeHeaderOptions = {}
  ): Promise<CafeSettingsResponse> {
    return this.request('/admin/cafe-settings', {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: input,
      schema: cafeSettingsResponseSchema
    })
  }

  async getSchemaReadinessReport(accessToken: string): Promise<unknown> {
    return this.request('/admin/schema-readiness', {
      accessToken,
      schema: z.unknown()
    })
  }

  async createAdminOrder(accessToken: string, input: unknown, options: CafeHeaderOptions = {}): Promise<unknown> {
    return this.request('/admin/orders', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: z.unknown()
    })
  }

  async updateAdminOrderStatus(accessToken: string, input: { nextStatus: string; orderId: string; tableId?: string | null }, options: CafeHeaderOptions = {}): Promise<unknown> {
    return this.request(
      input.tableId
        ? `/admin/tables/${encodeURIComponent(input.tableId)}/orders/${encodeURIComponent(input.orderId)}`
        : `/admin/orders/${encodeURIComponent(input.orderId)}/status`,
      {
        accessToken,
        cafeId: options.cafeId,
        method: 'PATCH',
        body: {
          status: input.nextStatus
        },
        schema: z.unknown()
      }
    )
  }

  async updateAdminOrderItem(accessToken: string, input: { action: string; itemId: string; orderId: string }, options: CafeHeaderOptions = {}): Promise<unknown> {
    return this.request(
      `/admin/orders/${encodeURIComponent(input.orderId)}/items/${encodeURIComponent(input.itemId)}`,
      {
        accessToken,
        cafeId: options.cafeId,
        method: 'PATCH',
        body: {
          action: input.action
        },
        schema: z.unknown()
      }
    )
  }

  async clearTableSession(accessToken: string, input: { sessionId: string; tableId: string }, options: CafeHeaderOptions = {}): Promise<unknown> {
    return this.request(`/admin/tables/${encodeURIComponent(input.tableId)}/session`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'DELETE',
      body: {
        sessionId: input.sessionId
      },
      schema: z.unknown()
    })
  }

  async getMenuCategories(input: { cafeSlug?: string } = {}): Promise<unknown> {
    const params = new URLSearchParams()
    if (input.cafeSlug) params.set('cafeSlug', input.cafeSlug)

    return this.request(`/menu/categories${params.size > 0 ? `?${params}` : ''}`, {
      cache: 'no-store',
      schema: z.unknown()
    })
  }

  async getMenuItems(input: { cafeSlug?: string } = {}): Promise<unknown> {
    const params = new URLSearchParams()
    if (input.cafeSlug) params.set('cafeSlug', input.cafeSlug)

    return this.request(`/menu/items${params.size > 0 ? `?${params}` : ''}`, {
      cache: 'no-store',
      schema: z.unknown()
    })
  }

  async getTables(input: { cafeSlug?: string } = {}): Promise<unknown> {
    const params = new URLSearchParams()
    if (input.cafeSlug) params.set('cafeSlug', input.cafeSlug)

    return this.request(`/menu/tables${params.size > 0 ? `?${params}` : ''}`, {
      schema: z.unknown()
    })
  }

  async getAdminTables(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<AdminTablesResponse> {
    return this.request('/admin/tables', {
      accessToken,
      cafeId: options.cafeId,
      schema: adminTablesResponseSchema
    })
  }

  async createTable(
    accessToken: string,
    input: TableRequest,
    options: CafeHeaderOptions = {}
  ): Promise<TableMutationResponse> {
    return this.request('/admin/tables', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: tableMutationResponseSchema
    })
  }

  async updateTable(
    accessToken: string,
    input: TableRequest & { tableId: string },
    options: CafeHeaderOptions = {}
  ): Promise<TableMutationResponse> {
    return this.request(`/admin/tables/${encodeURIComponent(input.tableId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        label: input.label,
        qrCode: input.qrCode
      },
      schema: tableMutationResponseSchema
    })
  }

  async updateTableStatus(
    accessToken: string,
    input: TableStatusRequest & { tableId: string },
    options: CafeHeaderOptions = {}
  ): Promise<TableMutationResponse> {
    return this.request(`/admin/tables/${encodeURIComponent(input.tableId)}/status`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        isActive: input.isActive
      },
      schema: tableMutationResponseSchema
    })
  }

  async getAdminStaff(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<AdminStaffMembersResponse> {
    return this.request('/admin/staff', {
      accessToken,
      cafeId: options.cafeId,
      schema: adminStaffMembersResponseSchema
    })
  }

  async inviteStaff(
    accessToken: string,
    input: StaffInviteRequest,
    options: CafeHeaderOptions = {}
  ): Promise<StaffMembershipMutationResponse> {
    return this.request('/admin/staff', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: staffMembershipMutationResponseSchema
    })
  }

  async createStaff(
    accessToken: string,
    input: StaffCreateRequest,
    options: CafeHeaderOptions = {}
  ): Promise<StaffMembershipMutationResponse> {
    return this.request('/admin/staff/users', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: staffMembershipMutationResponseSchema
    })
  }

  async updateStaffRole(
    accessToken: string,
    input: StaffRoleRequest & { membershipId: string },
    options: CafeHeaderOptions = {}
  ): Promise<StaffMembershipMutationResponse> {
    return this.request(`/admin/staff/${encodeURIComponent(input.membershipId)}/role`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        role: input.role
      },
      schema: staffMembershipMutationResponseSchema
    })
  }

  async updateStaffStatus(
    accessToken: string,
    input: StaffStatusRequest & { membershipId: string },
    options: CafeHeaderOptions = {}
  ): Promise<StaffMembershipMutationResponse> {
    return this.request(`/admin/staff/${encodeURIComponent(input.membershipId)}/status`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        status: input.status
      },
      schema: staffMembershipMutationResponseSchema
    })
  }

  async getAdminMenuCategories(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<AdminMenuCategoriesResponse> {
    return this.request('/admin/menu/categories', {
      accessToken,
      cafeId: options.cafeId,
      schema: adminMenuCategoriesResponseSchema
    })
  }

  async createMenuCategory(
    accessToken: string,
    input: MenuCategoryRequest,
    options: CafeHeaderOptions = {}
  ): Promise<MenuCategoryMutationResponse> {
    return this.request('/admin/menu/categories', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: menuCategoryMutationResponseSchema
    })
  }

  async updateMenuCategory(
    accessToken: string,
    input: MenuCategoryRequest & { categoryId: string },
    options: CafeHeaderOptions = {}
  ): Promise<MenuCategoryMutationResponse> {
    return this.request(`/admin/menu/categories/${encodeURIComponent(input.categoryId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        name: input.name,
        sortOrder: input.sortOrder
      },
      schema: menuCategoryMutationResponseSchema
    })
  }

  async updateMenuCategoryOrder(
    accessToken: string,
    input: MenuCategoryOrderRequest,
    options: CafeHeaderOptions = {}
  ): Promise<MutationOkResponse> {
    return this.request('/admin/menu/categories/order', {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: input,
      schema: mutationOkResponseSchema
    })
  }

  async updateMenuCategoryStatus(
    accessToken: string,
    input: MenuCategoryStatusRequest & { categoryId: string },
    options: CafeHeaderOptions = {}
  ): Promise<MenuCategoryMutationResponse> {
    return this.request(
      `/admin/menu/categories/${encodeURIComponent(input.categoryId)}/status`,
      {
        accessToken,
        cafeId: options.cafeId,
        method: 'PATCH',
        body: {
          isActive: input.isActive
        },
        schema: menuCategoryMutationResponseSchema
      }
    )
  }

  async getAdminMenuItems(
    accessToken: string,
    options: CafeHeaderOptions = {}
  ): Promise<AdminMenuItemsResponse> {
    return this.request('/admin/menu/items', {
      accessToken,
      cafeId: options.cafeId,
      schema: adminMenuItemsResponseSchema
    })
  }

  async createMenuItem(
    accessToken: string,
    input: MenuItemRequest,
    options: CafeHeaderOptions = {}
  ): Promise<MenuItemMutationResponse> {
    return this.request('/admin/menu/items', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: menuItemMutationResponseSchema
    })
  }

  async updateMenuItem(
    accessToken: string,
    input: MenuItemRequest & { itemId: string },
    options: CafeHeaderOptions = {}
  ): Promise<MenuItemMutationResponse> {
    return this.request(`/admin/menu/items/${encodeURIComponent(input.itemId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        dietType: input.dietType,
        imageUrl: input.imageUrl,
        priceCents: input.priceCents,
        halfPriceCents: input.halfPriceCents,
        fullPriceCents: input.fullPriceCents,
        sortOrder: input.sortOrder,
        isAvailable: input.isAvailable
      },
      schema: menuItemMutationResponseSchema
    })
  }

  async updateMenuItemAvailability(
    accessToken: string,
    input: MenuItemAvailabilityRequest & { itemId: string },
    options: CafeHeaderOptions = {}
  ): Promise<MenuItemMutationResponse> {
    return this.request(`/admin/menu/items/${encodeURIComponent(input.itemId)}/availability`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: {
        isAvailable: input.isAvailable
      },
      schema: menuItemMutationResponseSchema
    })
  }

  async updateMenuItemOrder(
    accessToken: string,
    input: MenuItemOrderRequest,
    options: CafeHeaderOptions = {}
  ): Promise<MutationOkResponse> {
    return this.request('/admin/menu/items/order', {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: input,
      schema: mutationOkResponseSchema
    })
  }

  async getTabs(accessToken: string, options: CafeHeaderOptions = {}): Promise<AdminTabsData> {
    return this.request('/admin/tabs', {
      accessToken,
      cafeId: options.cafeId,
      schema: adminTabsDataSchema
    })
  }

  async getTabDetail(accessToken: string, input: { tabId: string }, options: CafeHeaderOptions = {}): Promise<AdminTabDetailData> {
    return this.request(`/admin/tabs/${encodeURIComponent(input.tabId)}`, {
      accessToken,
      cafeId: options.cafeId,
      schema: adminTabDetailDataSchema
    })
  }

  async createTab(accessToken: string, input: { name: string; phone: string }, options: CafeHeaderOptions = {}): Promise<CreateTabResponse> {
    return this.request('/admin/tabs', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: createTabResponseSchema
    })
  }

  async addTabPayment(accessToken: string, input: { amountCents: number; tabId: string }, options: CafeHeaderOptions = {}): Promise<AddTabPaymentResponse> {
    return this.request(`/admin/tabs/${encodeURIComponent(input.tabId)}/payments`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: {
        amountCents: input.amountCents
      },
      schema: addTabPaymentResponseSchema
    })
  }

  async transferTableSessionToTab(accessToken: string, input: { sessionId: string; tabAccountId: string; tableId: string }, options: CafeHeaderOptions = {}): Promise<MutationOkResponse> {
    return this.request(
      `/admin/tables/${encodeURIComponent(input.tableId)}/session/${encodeURIComponent(input.sessionId)}/transfer-to-tab`,
      {
        accessToken,
        cafeId: options.cafeId,
        method: 'POST',
        body: {
          tabAccountId: input.tabAccountId
        },
        schema: mutationOkResponseSchema
      }
    )
  }

  async getOutCheckReceipt(accessToken: string, input: { outCheckId: string }, options: CafeHeaderOptions = {}): Promise<OutCheckReceiptResponse> {
    return this.request(`/admin/out-checks/${encodeURIComponent(input.outCheckId)}/receipt`, {
      accessToken,
      cafeId: options.cafeId,
      schema: outCheckReceiptResponseSchema
    })
  }

  async closeOutCheck(accessToken: string, input: { outCheckId: string }, options: CafeHeaderOptions = {}): Promise<MutationOkResponse> {
    return this.request(`/admin/out-checks/${encodeURIComponent(input.outCheckId)}/close`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      schema: mutationOkResponseSchema
    })
  }

  async transferOutCheckToTab(accessToken: string, input: { outCheckId: string; tabAccountId: string }, options: CafeHeaderOptions = {}): Promise<MutationOkResponse> {
    return this.request(`/admin/out-checks/${encodeURIComponent(input.outCheckId)}/transfer-to-tab`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: {
        tabAccountId: input.tabAccountId
      },
      schema: mutationOkResponseSchema
    })
  }

  async getVendors(accessToken: string, input: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/vendors', { accessToken, cafeId: input.cafeId, schema: z.unknown() })
  }

  async getPurchaseItems(accessToken: string, input: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/purchase-items', { accessToken, cafeId: input.cafeId, schema: z.unknown() })
  }

  async getPurchases(accessToken: string, limit?: number, input: { cafeId?: string } = {}): Promise<unknown> {
    const params = new URLSearchParams()

    if (limit !== undefined) params.set('limit', String(limit))

    return this.request(`/admin/purchases${params.size > 0 ? `?${params}` : ''}`, {
      accessToken,
      cafeId: input.cafeId,
      schema: z.unknown()
    })
  }

  async getPurchasesData(
    accessToken: string,
    input: { cafeId?: string; page?: number; pageSize?: number } = {}
  ): Promise<unknown> {
    const params = new URLSearchParams()

    if (input.page !== undefined) params.set('page', String(input.page))
    if (input.pageSize !== undefined) params.set('pageSize', String(input.pageSize))

    return this.request(`/admin/purchases-data${params.size > 0 ? `?${params}` : ''}`, {
      accessToken,
      cafeId: input.cafeId,
      schema: z.unknown()
    })
  }

  async createVendor(accessToken: string, input: unknown, options: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/vendors', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: z.unknown()
    })
  }

  async updateVendorStatus(
    accessToken: string,
    input: { isActive: boolean; vendorId: string },
    options: { cafeId?: string } = {}
  ): Promise<unknown> {
    return this.request(`/admin/vendors/${encodeURIComponent(input.vendorId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: { isActive: input.isActive },
      schema: z.unknown()
    })
  }

  async createPurchaseItem(accessToken: string, input: unknown, options: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/purchase-items', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: z.unknown()
    })
  }

  async updatePurchaseItemStatus(
    accessToken: string,
    input: { isActive: boolean; itemId: string },
    options: { cafeId?: string } = {}
  ): Promise<unknown> {
    return this.request(`/admin/purchase-items/${encodeURIComponent(input.itemId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: { isActive: input.isActive },
      schema: z.unknown()
    })
  }

  async createPurchase(accessToken: string, input: unknown, options: { cafeId?: string } = {}): Promise<unknown> {
    return this.request('/admin/purchases', {
      accessToken,
      cafeId: options.cafeId,
      method: 'POST',
      body: input,
      schema: z.unknown()
    })
  }

  async updatePurchase(
    accessToken: string,
    input: { payload: unknown; purchaseId: string },
    options: { cafeId?: string } = {}
  ): Promise<unknown> {
    return this.request(`/admin/purchases/${encodeURIComponent(input.purchaseId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'PATCH',
      body: { payload: input.payload },
      schema: z.unknown()
    })
  }

  async deletePurchase(accessToken: string, input: { purchaseId: string }, options: { cafeId?: string } = {}): Promise<unknown> {
    return this.request(`/admin/purchases/${encodeURIComponent(input.purchaseId)}`, {
      accessToken,
      cafeId: options.cafeId,
      method: 'DELETE',
      schema: z.unknown()
    })
  }

  async getPublicMenu(cafeSlug: string) {
    return this.request(`/c/${encodeURIComponent(cafeSlug)}/menu`, { schema: publicMenuResponseSchema, cache: 'no-store' })
  }

  async resolveGlobalTableQr(token: string) {
    return this.request(`/q/${encodeURIComponent(token)}/resolve`, { schema: globalTableQrResponseSchema, cache: 'no-store' })
  }

  async resolveTableCode(input: { cafeSlug: string; code: string }) {
    return this.request(`/c/${encodeURIComponent(input.cafeSlug)}/tables/${encodeURIComponent(input.code)}/resolve`, {
      schema: tableResolutionResponseSchema, cache: 'no-store'
    })
  }

  async request<TSchema extends z.ZodTypeAny>(
    path: string,
    options: RequestOptions<TSchema>
  ): Promise<z.infer<TSchema>> {
    const url = new URL(path, this.baseUrl)
    const headers =
      options.body === undefined ? new Headers() : new Headers({ 'content-type': 'application/json' })

    if (options.accessToken) {
      headers.set('authorization', `Bearer ${options.accessToken}`)
    }

    if (options.cafeId) {
      headers.set('x-cafepos-cafe-id', options.cafeId)
    }

    const response = await fetch(url, {
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: options.cache,
      headers,
      method: options.method ?? 'GET',
      signal: AbortSignal.timeout(this.timeoutMs)
    })

    const payload: unknown = await response.json().catch(() => null)

    if (!response.ok) {
      const parsedError = serviceErrorResponseSchema.safeParse(payload)

      if (parsedError.success) {
        throw new BackendHttpError(response.status, parsedError.data.error)
      }

      throw new BackendHttpError(response.status, {
        code: 'request_error',
        message: `Backend service request failed with status ${response.status}`,
        requestId: response.headers.get('x-request-id') ?? 'unknown'
      })
    }

    return options.schema.parse(payload)
  }
}

export function createBackendHttpClient(): BackendHttpClient {
  const baseUrl = process.env.BACKEND_SERVICE_URL

  if (!baseUrl) {
    throw new Error('Missing environment variable: BACKEND_SERVICE_URL')
  }

  return new BackendHttpClient({ baseUrl })
}
