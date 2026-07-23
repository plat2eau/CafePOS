import type { AdminTabDetailData, AdminTabsData } from '@/lib/admin-data'

export type FlashState = {
  tone: 'success' | 'error'
  message: string
}

export type AdminTabsClientProps = {
  initialData?: AdminTabsData
  initialDetail?: AdminTabDetailData
}
