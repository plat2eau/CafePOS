import 'server-only'

import { verifyAdminSession } from '@/lib/backend/supabase/auth'
import {
  clearTableSession,
  updateOrderItem,
  updateOrderStatus
} from '@/lib/backend/supabase/admin-live-ordering'
import { createAdminOrder } from '@/lib/backend/supabase/admin-ordering'
import {
  createOrRefreshTableSession,
  createTableServiceRequest,
  placeTableOrder,
  restoreTableSession
} from '@/lib/backend/supabase/live-ordering'
import { getTableOrderingPageData } from '@/lib/backend/supabase/table-ordering-page'
import {
  addTabPayment,
  closeOutCheck,
  createTab,
  getOutCheckReceipt,
  transferOutCheckToTab,
  transferTableSessionToTab
} from '@/lib/backend/supabase/tabs-out-checks'
import {
  createPurchase,
  createPurchaseItem,
  createVendor,
  deletePurchase,
  updatePurchase,
  updatePurchaseItemStatus,
  updateVendorStatus
} from '@/lib/backend/supabase/purchases'
import { getSchemaReadinessReport } from '@/lib/backend/supabase/schema-readiness'
import {
  getAdminDashboardData,
  getAdminMenuCategories,
  getAdminMenuItems,
  getAdminOverviewData,
  getAdminPurchaseItems,
  getAdminPurchases,
  getAdminPurchasesData,
  getAdminTabDetailData,
  getAdminTableOptions,
  getAdminTabsData,
  getAdminVendors
} from '@/lib/backend/supabase/admin-data'
import { getAdminAuthContext, requireAdminAuth } from '@/lib/admin-auth'
import type { Backend } from '@/lib/backend/types'

export function createSupabaseBackend(): Backend {
  return {
    admin: {
      getOverview: getAdminOverviewData,
      getDashboard: getAdminDashboardData,
      getSchemaReadinessReport
    },
    auth: {
      getAdminContext: getAdminAuthContext,
      requireAdmin: requireAdminAuth,
      verifySession: verifyAdminSession
    },
    orders: {
      createAdminOrder,
      placeTableOrder,
      updateStatus: updateOrderStatus,
      updateItem: updateOrderItem
    },
    tableSessions: {
      createOrRefreshSession: createOrRefreshTableSession,
      createServiceRequest: createTableServiceRequest,
      restoreSession: restoreTableSession,
      clearSession: clearTableSession,
      getOrderingPageData: getTableOrderingPageData
    },
    outChecks: {
      getReceipt: getOutCheckReceipt,
      closeOutCheck,
      transferOutCheckToTab
    },
    tabs: {
      getTabs: getAdminTabsData,
      getTabDetail: getAdminTabDetailData,
      createTab,
      addPayment: addTabPayment,
      transferTableSessionToTab
    },
    menu: {
      getCategories: getAdminMenuCategories,
      getItems: getAdminMenuItems,
      getTables: getAdminTableOptions
    },
    purchases: {
      getVendors: getAdminVendors,
      getPurchaseItems: getAdminPurchaseItems,
      getPurchases: getAdminPurchases,
      getPurchasesData: getAdminPurchasesData,
      createVendor,
      updateVendorStatus,
      createPurchaseItem,
      updatePurchaseItemStatus,
      createPurchase,
      updatePurchase,
      deletePurchase
    }
  }
}
