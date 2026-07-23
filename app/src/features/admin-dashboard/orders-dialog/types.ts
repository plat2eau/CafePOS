import type { AdminDashboardOrderDetail } from '@/lib/admin-data'

export type DashboardOrderGroup = {
  id: string
  type: 'table_session' | 'out_check'
  title: string
  location: string
  name: string
  phone: string
  time: string
  totalCents: number
  billableTotalCents: number
  itemCount: number
  orders: AdminDashboardOrderDetail[]
}
