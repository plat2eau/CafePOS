import { describe, expect, test } from 'vitest'

import { searchMenuItems } from '../../app/src/lib/menu-search'

const categories = new Map([
  ['coffee', 'Coffee'],
  ['food', 'Food']
])

const items = [
  {
    category_id: 'coffee',
    description: 'Single shot',
    name: 'Espresso',
    sort_order: 20
  },
  {
    category_id: 'coffee',
    description: 'With foam',
    name: 'Cappuccino',
    sort_order: 10
  },
  {
    category_id: 'food',
    description: 'Veg sandwich',
    name: 'Grilled Sandwich',
    sort_order: 30
  }
]

describe('menu search', () => {
  test('returns original ordering for blank queries', () => {
    expect(searchMenuItems(items, '   ', categories)).toEqual(items)
  })

  test('matches by item name and ranks exact-ish names first', () => {
    expect(searchMenuItems(items, 'cap', categories).map((item) => item.name)).toEqual(['Cappuccino'])
  })

  test('matches category terms', () => {
    expect(searchMenuItems(items, 'coffee', categories).map((item) => item.name)).toEqual([
      'Cappuccino',
      'Espresso'
    ])
  })

  test('matches small typos in long terms', () => {
    expect(searchMenuItems(items, 'sandwch', categories).map((item) => item.name)).toEqual([
      'Grilled Sandwich'
    ])
  })
})
