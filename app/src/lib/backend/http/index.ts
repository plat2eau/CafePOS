import 'server-only'

import { cookies } from 'next/headers'
import {
  accessTokenCookieName,
  activeCafeCookieName,
  getAdminCookieOptions,
  refreshTokenCookieName
} from '@/lib/admin-auth'
import type {
  Backend,
  BackendMutationError,
  CreateAdminOrderResult,
  ClearTableSessionResult,
  DashboardRangeInput,
  DeletePurchaseInput,
  PurchaseItemMutationResult,
  PurchaseMutationResult,
  RestoreTableSessionResult,
  UpdateOrderItemResult,
  UpdateOrderStatusResult,
  UpdatePurchaseInput,
  UpdatePurchaseItemStatusInput,
  UpdateVendorStatusInput,
  VendorMutationResult
} from '@/lib/backend/types'

import { BackendHttpError, createBackendHttpClient } from './client'
import { loadAdminContextFromServiceTokens } from './admin-auth'

function notMigrated(method: string): () => Promise<never> {
  return async () => {
    throw new Error(`Backend service method is not migrated yet: ${method}`)
  }
}

async function getAdminAccessToken(): Promise<string> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(accessTokenCookieName)?.value
  const refreshToken = cookieStore.get(refreshTokenCookieName)?.value

  if (!accessToken || !refreshToken) {
    throw new BackendHttpError(401, {
      code: 'unauthorized',
      message: 'Admin session is required.',
      requestId: 'next'
    })
  }

  const result = await loadAdminContextFromServiceTokens({
    accessToken,
    refreshToken
  })

  if (!result.auth) {
    throw new BackendHttpError(401, {
      code: 'unauthorized',
      message: 'Admin session is invalid or expired.',
      requestId: 'next'
    })
  }

  if (result.refreshedSession) {
    const options = getAdminCookieOptions()

    try {
      cookieStore.set(accessTokenCookieName, result.refreshedSession.accessToken, options)
      cookieStore.set(refreshTokenCookieName, result.refreshedSession.refreshToken, options)
    } catch {
      // Server components can use the refreshed token for this render, but cannot write cookies.
    }
  }

  return result.refreshedSession?.accessToken ?? accessToken
}

async function getAdminRequestContext(): Promise<{ accessToken: string; cafeId?: string }> {
  const cookieStore = await cookies()

  return {
    accessToken: await getAdminAccessToken(),
    cafeId: cookieStore.get(activeCafeCookieName)?.value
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
      verifySession: notMigrated('auth.verifySession')
    },
    orders: {
      createAdminOrder: async (input): Promise<CreateAdminOrderResult> => {
        try {
          return (await client.createAdminOrder(await getAdminAccessToken(), input)) as CreateAdminOrderResult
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
          await client.updateAdminOrderStatus(await getAdminAccessToken(), {
            tableId: input.tableId,
            orderId: input.orderId,
            nextStatus: input.nextStatus
          })
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      updateItem: async (input): Promise<UpdateOrderItemResult> => {
        try {
          return (await client.updateAdminOrderItem(await getAdminAccessToken(), input)) as UpdateOrderItemResult
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    tableSessions: {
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
          await client.clearTableSession(await getAdminAccessToken(), input)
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
          return await client.getOutCheckReceipt(await getAdminAccessToken(), input)
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      closeOutCheck: async (input) => {
        try {
          await client.closeOutCheck(await getAdminAccessToken(), input)
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      transferOutCheckToTab: async (input) => {
        try {
          await client.transferOutCheckToTab(await getAdminAccessToken(), input)
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    tabs: {
      getTabs: async () => client.getTabs(await getAdminAccessToken()) as never,
      getTabDetail: async (tabId) => {
        try {
          return await client.getTabDetail(await getAdminAccessToken(), { tabId }) as never
        } catch (error) {
          if (error instanceof BackendHttpError && error.status === 404) return null
          throw error
        }
      },
      createTab: async (input) => {
        try {
          return await client.createTab(await getAdminAccessToken(), input) as never
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      addPayment: async (input) => {
        try {
          return await client.addTabPayment(await getAdminAccessToken(), input) as never
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      },
      transferTableSessionToTab: async (input) => {
        try {
          await client.transferTableSessionToTab(await getAdminAccessToken(), input)
          return { ok: true }
        } catch (error) {
          if (error instanceof BackendHttpError) return toMutationError(error)
          throw error
        }
      }
    },
    menu: {
      getCategories: async () => client.getMenuCategories() as never,
      getItems: async () => client.getMenuItems() as never,
      getTables: async () => client.getTables() as never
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
      getPurchasesData: async () => {
        const context = await getAdminRequestContext()
        return client.getPurchasesData(context.accessToken, { cafeId: context.cafeId }) as never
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
