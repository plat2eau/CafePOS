import type { DietKind, MenuItem, Portion, SelectedOrderItem } from './types'

export function toPrice(priceCents: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR'
  }).format(priceCents / 100)
}

export function buildQuantityKey(itemId: string, portion?: Portion | null) {
  return portion ? `${itemId}::${portion}` : itemId
}

export function isPortionEnabled(item: Pick<MenuItem, 'half_price_cents' | 'full_price_cents'>) {
  return (item.half_price_cents ?? 0) > 0 && (item.full_price_cents ?? 0) > 0
}

export function getDietKind(input: {
  description: string | null
  dietType?: DietKind | null
}): DietKind | null {
  if (input.dietType) {
    return input.dietType
  }

  const description = input.description
  const normalized = description?.trim().toLowerCase() ?? ''
  if (!normalized) return null

  if (/\bnon[-\s]?veg\b/i.test(normalized)) {
    return 'non-veg'
  }

  if (/\begg\b/i.test(normalized)) {
    return 'egg'
  }

  if (/\bveg\b/i.test(normalized)) {
    return 'veg'
  }

  return null
}

export function getDisplayDescription(description: string | null) {
  if (!description?.trim()) {
    return null
  }

  const segments = description
    .split(/[•·|]/)
    .map((segment) => segment.trim())
    .filter(Boolean)

  if (segments.length < 2) {
    return description.trim()
  }

  const visibleSegments = segments.filter((segment) => {
    const normalized = segment.toLowerCase()

    if (/^non[-\s]?veg$/.test(normalized) || normalized === 'veg' || normalized === 'egg') {
      return false
    }

    if (/^services?$/.test(normalized)) {
      return false
    }

    if (/^\d+\s+servings?$/.test(normalized)) {
      return false
    }

    return true
  })

  return visibleSegments.length > 0 ? visibleSegments.join(' • ') : null
}

export function getSelectedItems(items: MenuItem[], quantities: Record<string, number>) {
  return items.flatMap<SelectedOrderItem>((item) => {
    if (!isPortionEnabled(item)) {
      const quantity = quantities[buildQuantityKey(item.id)] ?? 0
      return quantity > 0
        ? [{
          key: buildQuantityKey(item.id),
          itemId: item.id,
          portion: null,
          quantity,
          name: item.name,
          unitPriceCents: item.price_cents
        }]
        : []
    }

    const result: SelectedOrderItem[] = []
    const halfQuantity = quantities[buildQuantityKey(item.id, 'half')] ?? 0
    const fullQuantity = quantities[buildQuantityKey(item.id, 'full')] ?? 0

    if (halfQuantity > 0) {
      result.push({
        key: buildQuantityKey(item.id, 'half'),
        itemId: item.id,
        portion: 'half',
        quantity: halfQuantity,
        name: `${item.name} (Half)`,
        unitPriceCents: item.half_price_cents ?? 0
      })
    }

    if (fullQuantity > 0) {
      result.push({
        key: buildQuantityKey(item.id, 'full'),
        itemId: item.id,
        portion: 'full',
        quantity: fullQuantity,
        name: `${item.name} (Full)`,
        unitPriceCents: item.full_price_cents ?? 0
      })
    }

    return result
  })
}
