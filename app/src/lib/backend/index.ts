import 'server-only'

import { createSupabaseBackend } from '@/lib/backend/supabase'

export type {
  AdminBackend,
  AuthBackend,
  Backend,
  DashboardRangeInput,
  GetAdminAuthContextOptions,
  MenuBackend,
  OrdersBackend,
  OutChecksBackend,
  PurchasesBackend,
  TableSessionsBackend,
  TabsBackend
} from '@/lib/backend/types'

export const backend = createSupabaseBackend()
