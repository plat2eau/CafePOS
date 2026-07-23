import type { PlaceOrderActionState } from '@/app/table/[tableId]/actions'

export type Portion = 'half' | 'full'
export type DietKind = 'veg' | 'non-veg'

export type MenuCategory = {
  id: string
  name: string
}

export type MenuItem = {
  id: string
  category_id: string
  name: string
  description: string | null
  price_cents: number
  half_price_cents: number | null
  full_price_cents: number | null
  sort_order: number
}

export type CategorySection = MenuCategory & {
  anchorId: string
}

export type SelectedOrderItem = {
  key: string
  itemId: string
  portion: Portion | null
  quantity: number
  name: string
  unitPriceCents: number
}

export type GuestOrderingExperienceProps = {
  tableId: string
  categories: MenuCategory[]
  items: MenuItem[]
  action: (
    state: PlaceOrderActionState,
    formData: FormData
  ) => Promise<PlaceOrderActionState>
  guestName: string
  previewMode?: boolean
  onOrderSuccess?: () => boolean
}
