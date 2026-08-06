import 'server-only'

import { createHttpBackend } from '@/lib/backend/http'

export type {
  AdminBackend,
  AuthBackend,
  Backend,
  CafeSettingsBackend,
  DashboardRangeInput,
  GetAdminAuthContextOptions,
  MenuBackend,
  MenuCategoryMutationResult,
  MenuItemMutationResult,
  OrdersBackend,
  OutChecksBackend,
  PurchasesBackend,
  StaffBackend,
  TableSessionsBackend,
  TableMutationResult,
  TabsBackend,
  UpdateCafeSettingsResult,
  UpdateMenuCategoryInput,
  UpdateMenuCategoryStatusInput,
  UpdateMenuItemAvailabilityInput,
  UpdateMenuItemInput,
  UpdateManagedTableInput,
  UpdateManagedTableStatusInput
} from '@/lib/backend/types'

export const backend = createHttpBackend()
