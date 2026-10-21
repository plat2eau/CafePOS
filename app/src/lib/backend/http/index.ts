import 'server-only'

import { cookies } from 'next/headers'
import {
  activeCafeCookieName,
  getCachedAdminSessionContext
} from '@/lib/admin-session-context'
import type {
  Backend,
  BackendMutationError,
  CreateAdminOrderResult,
  ClearTableSessionResult,
  DashboardRangeInput,
  DeletePurchaseInput,
  MenuCategoryOrderMutationResult,
  MenuCategoryMutationResult,
  MenuItemOrderMutationResult,
  MenuItemMutationResult,
  PurchaseItemMutationResult,
  PurchaseMutationResult,
  RestoreTableSessionResult,
  TableMutationResult,
  StaffMembershipMutationResult,
  UpdateCafeSettingsResult,
  UpdateOrderItemResult,
  UpdateOrderStatusResult,
  UpdatePurchaseInput,
  UpdatePurchaseItemStatusInput,
  UpdateVendorStatusInput,
  VendorMutationResult
} from '@/lib/backend/types'

import { BackendHttpError, createBackendHttpClient } from './client'

function notMigrated(method: string): () => Promise<never> {
  return async () => {
    throw new Error(`Backend service method is not migrated yet: ${method}`)
  }
}

async function getAdminAccessToken(): Promise<string> {
  const session = await getCachedAdminSessionContext()

  if (!session) {
    throw new BackendHttpError(401, {
      code: 'unauthorized',
      message: 'Admin session is invalid or expired.',
      requestId: 'next'
    })
  }

  return session.accessToken
}

async function getAdminRequestContext(): Promise<{
  accessToken: string
  cafeId?: string
  cafeSlug?: string
}> {
  const cookieStore = await cookies()
  const session = await getCachedAdminSessionContext()

  if (!session) {
    throw new BackendHttpError(401, {
      code: 'unauthorized',
      message: 'Admin session is invalid or expired.',
      requestId: 'next'
    })
  }

  const cafeId = cookieStore.get(activeCafeCookieName)?.value
  const membership = cafeId
    ? (session.auth.memberships ?? []).find(
        (item) => item.cafe.id === cafeId && item.status === 'active'
      )
    : null

  return {
    accessToken: session.accessToken,
    cafeId,
    cafeSlug: membership?.cafe.slug ?? session.auth.activeCafe?.slug
  }
}

function toMutationError(error: BackendHttpError): BackendMutationError {
  return {
    ok: false,
    status: error.status,
    code: error.code,
    message: error.message
  }
}

export function createHttpBackend(): Backend {
  const client = createBackendHttpClient()

  return {
    admin: {
      getOverview: async () => {
        const context = await getAdminRequestContext()
        return client.getAdminOverview(context.accessToken, { cafeId: context.cafeId }) as never
      },
      getDashboard: async (input?: DashboardRangeInput) => {
        const context = await getAdminRequestContext()
        return client.getAdminDashboard(
          context.accessToken,
          { ...input, cafeId: context.cafeId }
        ) as never
      },
      getSchemaReadinessReport: async () =>
        client.getSchemaReadinessReport(await getAdminAccessToken()) as never
    },
    auth: {
      getAdminContext: notMigrated('auth.getAdminContext'),
      requireAdmin: notMigrated('auth.requireAdmin'),
      updateProfile: async (input) => {
        try {
          const response = await client.updateAdminProfile(await getAdminAccessToken(), input)
          return {
            ok: true,
            auth: response.auth
          }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      verifySession: notMigrated('auth.verifySession')
    },
    cafeSettings: {
      getAccount: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getCafeAccount(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.account
      },
      getSettings: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getCafeSettings(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.settings
      },
      updateSettings: async (input): Promise<UpdateCafeSettingsResult> => {
        try {
          const context = await getAdminRequestContext()
          const response = await client.updateCafeSettings(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )

          return {
            ok: true,
            settings: response.settings
          }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    orders: {
      createAdminOrder: async (input): Promise<CreateAdminOrderResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.createAdminOrder(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as CreateAdminOrderResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      placeTableOrder: (input) =>
        client.placeTableOrder({
          cafeSlug: input.cafeSlug,
          tableId: input.tableId,
          currentSessionId: input.currentSessionId,
          storedIdentity: input.storedIdentity,
          requestedItems: input.requestedItems,
          note: input.note
        }),
      updateStatus: async (input): Promise<UpdateOrderStatusResult> => {
        try {
          const context = await getAdminRequestContext()
          await client.updateAdminOrderStatus(
            context.accessToken,
            {
              tableId: input.tableId,
              orderId: input.orderId,
              nextStatus: input.nextStatus
            },
            { cafeId: context.cafeId }
          )
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateItem: async (input): Promise<UpdateOrderItemResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.updateAdminOrderItem(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as UpdateOrderItemResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    staff: {
      getStaff: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getAdminStaff(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.staff
      },
      createStaff: async (input): Promise<StaffMembershipMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.createStaff(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      inviteStaff: async (input): Promise<StaffMembershipMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.inviteStaff(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateRole: async (input): Promise<StaffMembershipMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateStaffRole(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateStatus: async (input): Promise<StaffMembershipMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateStaffStatus(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    tableSessions: {
      resolveGlobalTableQr: client.resolveGlobalTableQr.bind(client),
      resolveTableCode: client.resolveTableCode.bind(client),
      createOrRefreshSession: (input) =>
        client.createOrRefreshTableSession(input.tableId, {
          cafeSlug: input.cafeSlug,
          currentSessionId: input.currentSessionId,
          orderIdentity: input.orderIdentity,
          providedPin: input.providedPin || undefined
        }),
      createServiceRequest: (input) =>
        client.createTableServiceRequest(input.tableId, {
          cafeSlug: input.cafeSlug,
          currentSessionId: input.currentSessionId,
          requestType: input.requestType,
          note: input.note
        }),
      restoreSession: async (input): Promise<RestoreTableSessionResult> => {
        try {
          const result = await client.restoreTableSession(input.tableId, {
            cafeSlug: input.cafeSlug,
            sessionId: input.sessionId
          })

          if (result.ok) {
            return result
          }

          return {
            ok: false,
            status: 404,
            code: result.error.code,
            message: result.error.message
          }
        } catch (error) {
          if (error instanceof BackendHttpError) {
            return {
              ok: false,
              status: error.status,
              code: error.code,
              message: error.message
            }
          }

          throw error
        }
      },
      clearSession: async (input): Promise<ClearTableSessionResult> => {
        try {
          const context = await getAdminRequestContext()
          await client.clearTableSession(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      getOrderingPageData: client.getTableOrderingPageData.bind(client)
    },
    outChecks: {
      getReceipt: async (input) => {
        try {
          const context = await getAdminRequestContext()
          return await client.getOutCheckReceipt(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      closeOutCheck: async (input) => {
        try {
          const context = await getAdminRequestContext()
          await client.closeOutCheck(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      transferOutCheckToTab: async (input) => {
        try {
          const context = await getAdminRequestContext()
          await client.transferOutCheckToTab(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    tabs: {
      getTabs: async () => {
        const context = await getAdminRequestContext()
        return client.getTabs(context.accessToken, { cafeId: context.cafeId }) as never
      },
      getTabDetail: async (tabId) => {
        try {
          const context = await getAdminRequestContext()
          return await client.getTabDetail(
            context.accessToken,
            { tabId },
            { cafeId: context.cafeId }
          ) as never
        } catch (error) {
          if (error instanceof BackendHttpError && error.status === 404) return null
          throw error
        }
      },
      createTab: async (input) => {
        try {
          const context = await getAdminRequestContext()
          return await client.createTab(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          ) as never
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      addPayment: async (input) => {
        try {
          const context = await getAdminRequestContext()
          return await client.addTabPayment(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          ) as never
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      transferTableSessionToTab: async (input) => {
        try {
          const context = await getAdminRequestContext()
          await client.transferTableSessionToTab(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    menu: {
      getCategories: async () => {
        const context = await getAdminRequestContext()
        return client.getMenuCategories({ cafeSlug: context.cafeSlug }) as never
      },
      getItems: async () => {
        const context = await getAdminRequestContext()
        return client.getMenuItems({ cafeSlug: context.cafeSlug }) as never
      },
      getTables: async () => {
        const context = await getAdminRequestContext()
        return client.getTables({ cafeSlug: context.cafeSlug }) as never
      },
      getManagedTables: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getAdminTables(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.tables
      },
      createTable: async (input): Promise<TableMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.createTable(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateTable: async (input): Promise<TableMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateTable(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateTableStatus: async (input): Promise<TableMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateTableStatus(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      getManagedCategories: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getAdminMenuCategories(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.categories
      },
      createCategory: async (input): Promise<MenuCategoryMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.createMenuCategory(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateCategory: async (input): Promise<MenuCategoryMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuCategory(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateCategoryOrder: async (input): Promise<MenuCategoryOrderMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuCategoryOrder(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateCategoryStatus: async (input): Promise<MenuCategoryMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuCategoryStatus(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      getManagedItems: async () => {
        const context = await getAdminRequestContext()
        const response = await client.getAdminMenuItems(
          context.accessToken,
          { cafeId: context.cafeId }
        )

        return response.items
      },
      createItem: async (input): Promise<MenuItemMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.createMenuItem(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateItem: async (input): Promise<MenuItemMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuItem(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateItemAvailability: async (input): Promise<MenuItemMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuItemAvailability(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateItemOrder: async (input): Promise<MenuItemOrderMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return await client.updateMenuItemOrder(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    purchases: {
      getVendors: async () => {
        const context = await getAdminRequestContext()
        return client.getVendors(context.accessToken, { cafeId: context.cafeId }) as never
      },
      getPurchaseItems: async () => {
        const context = await getAdminRequestContext()
        return client.getPurchaseItems(context.accessToken, { cafeId: context.cafeId }) as never
      },
      getPurchases: async (limit) =>
      {
        const context = await getAdminRequestContext()
        return client.getPurchases(context.accessToken, limit, { cafeId: context.cafeId }) as never
      },
      getPurchasesData: async (input) => {
        const context = await getAdminRequestContext()
        return client.getPurchasesData(context.accessToken, {
          ...input,
          cafeId: context.cafeId
        }) as never
      },
      createVendor: async (input): Promise<VendorMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.createVendor(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as VendorMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateVendorStatus: async (
        input: UpdateVendorStatusInput
      ): Promise<VendorMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.updateVendorStatus(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as VendorMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      createPurchaseItem: async (input): Promise<PurchaseItemMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.createPurchaseItem(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as PurchaseItemMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updatePurchaseItemStatus: async (
        input: UpdatePurchaseItemStatusInput
      ): Promise<PurchaseItemMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.updatePurchaseItemStatus(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as PurchaseItemMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      createPurchase: async (input): Promise<PurchaseMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.createPurchase(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as PurchaseMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updatePurchase: async (input: UpdatePurchaseInput): Promise<PurchaseMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.updatePurchase(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as PurchaseMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      deletePurchase: async (input: DeletePurchaseInput): Promise<PurchaseMutationResult> => {
        try {
          const context = await getAdminRequestContext()
          return (await client.deletePurchase(
            context.accessToken,
            input,
            { cafeId: context.cafeId }
          )) as PurchaseMutationResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    }
  }
}
