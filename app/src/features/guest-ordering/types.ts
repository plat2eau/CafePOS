import type { PlaceOrderActionState } from '@/features/table-actions/actions'

export type Portion = 'half' | 'full'
export type DietKind = 'veg' | 'egg' | 'non-veg'
export type DietFilter = 'all' | DietKind

export type MenuCategory = {
  id: string
  name: string
}

export type MenuItem = {
  id: string
  category_id: string
  name: string
  description: string | null
  diet_type: DietKind | null
  image_url: string | null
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

export type MenuItemDetail = {
  item: MenuItem
  portion: Portion | null
  title: string
  priceCents: number
  quantity: number
}

export type GuestOrderingExperienceProps = {
  tableId: string
  cafeSlug: string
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
