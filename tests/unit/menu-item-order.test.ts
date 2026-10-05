import { describe, expect, test } from 'vitest'
import { getMenuItemFormSortOrder, parseMenuItemForm } from '@/features/menu-management/helpers'

describe('menu item form order', () => {
  const items = [
    { categoryId: 'coffee', sortOrder: 0 },
    { categoryId: 'coffee', sortOrder: 30 },
    { categoryId: 'food', sortOrder: 90 }
  ]

  test('appends new items in the selected category', () => {
    expect(getMenuItemFormSortOrder(items, 'coffee')).toBe(40)
    expect(getMenuItemFormSortOrder(items, 'food')).toBe(100)
    expect(getMenuItemFormSortOrder(items, 'empty')).toBe(0)
  })

  test('editing retains the existing order even when changing category', () => {
    expect(getMenuItemFormSortOrder(items, 'coffee', { sortOrder: 20 })).toBe(20)
    expect(getMenuItemFormSortOrder(items, 'food', { sortOrder: 20 })).toBe(20)
  })

  test('hidden form value survives item validation', () => {
    const form = new FormData()
    form.set('categoryId', 'coffee')
    form.set('name', 'Espresso')
    form.set('price', '150')
    form.set('sortOrder', String(getMenuItemFormSortOrder(items, 'coffee', { sortOrder: 30 })))
    form.set('isAvailable', 'on')
    const result = parseMenuItemForm(form)
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.sortOrder).toBe(30)
  })
})
