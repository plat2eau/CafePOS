import {
  menuCategoryRequestSchema,
  menuItemRequestSchema
} from '@cafepos/backend-contract'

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
