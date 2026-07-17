import 'server-only'

import { createHttpBackend } from '@/lib/backend/http'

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

export const backend = createHttpBackend()
