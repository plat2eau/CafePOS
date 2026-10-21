import {
  type AdminMenuCategory,
  type AdminMenuItem,
  menuCategoryRequestSchema,
  menuItemRequestSchema
} from '@cafepos/backend-contract'

export type MenuItemGroup = {
  key: string
  title: string
  items: AdminMenuItem[]
}

export function groupMenuItemsByCategory(
  categories: AdminMenuCategory[],
  items: AdminMenuItem[]
): MenuItemGroup[] {
  const groupsByCategory = new Map(
    categories.map((category) => [
      category.id,
      {
        key: category.id,
        title: category.name,
        items: [] as AdminMenuItem[]
      }
    ])
  )

  for (const item of items) {
    const group = groupsByCategory.get(item.categoryId)

    if (group) {
      group.items.push(item)
    } else {
      groupsByCategory.set(item.categoryId, {
        key: item.categoryId,
        title: item.categoryName,
        items: [item]
      })
    }
  }

  return Array.from(groupsByCategory.values()).filter((group) => group.items.length > 0)
}

export function parseMenuCategoryForm(formData: FormData) {
  const sortOrder = Number(formData.get('sortOrder') ?? 0)

  return menuCategoryRequestSchema.safeParse({
    name: String(formData.get('name') ?? '').trim(),
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0
  })
}

export function toFieldErrors(error: { flatten: () => { fieldErrors: Record<string, string[]> } }) {
  const { fieldErrors } = error.flatten()

  return Object.fromEntries(
    Object.entries(fieldErrors).flatMap(([field, messages]) =>
      messages[0] ? [[field, messages[0]]] : []
    )
  )
}

function getNullableText(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? '').trim()

  return value.length > 0 ? value : null
}

function getRupeeCents(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? '').trim()

  if (!value) return null

  const parsed = Number(value)

  return Number.isFinite(parsed) ? Math.round(parsed * 100) : Number.NaN
}

export function parseMenuItemForm(formData: FormData) {
  const sortOrder = Number(formData.get('sortOrder') ?? 0)

  return menuItemRequestSchema.safeParse({
    categoryId: String(formData.get('categoryId') ?? '').trim(),
    name: String(formData.get('name') ?? '').trim(),
    description: getNullableText(formData, 'description'),
    dietType: getNullableText(formData, 'dietType'),
    imageUrl: getNullableText(formData, 'imageUrl'),
    priceCents: getRupeeCents(formData, 'price') ?? 0,
    halfPriceCents: getRupeeCents(formData, 'halfPrice'),
    fullPriceCents: getRupeeCents(formData, 'fullPrice'),
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
    isAvailable: formData.get('isAvailable') === 'on'
  })
}

export function toRupees(priceCents: number | null) {
  return priceCents === null ? '' : String(priceCents / 100)
}

// Edits retain their existing order, including when the category changes.
export function getMenuItemFormSortOrder(
  items: Pick<AdminMenuItem, 'categoryId' | 'sortOrder'>[],
  categoryId: string,
  item?: Pick<AdminMenuItem, 'sortOrder'>
) {
  if (item) return item.sortOrder

  const categoryItems = items.filter((entry) => entry.categoryId === categoryId)
  return categoryItems.length > 0
    ? Math.max(...categoryItems.map((entry) => entry.sortOrder)) + 10
    : 0
}
