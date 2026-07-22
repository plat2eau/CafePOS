import { describe, expect, test } from 'vitest'

import {
  buildKotBluetoothPrintJson,
  buildKotPayloadForOrders,
  isKotPayload
} from '../../app/src/lib/kot-print'

type TestOrder = Parameters<typeof buildKotPayloadForOrders>[0]['orders'][number]

function order(overrides: Partial<TestOrder> = {}): TestOrder {
  return {
    created_at: '2026-07-22T10:00:00.000Z',
    guest_name: 'Guest',
    id: '11111111-1111-4111-8111-111111111111',
    items: [
      {
        id: 'item-1',
        item_name: 'Paneer Roll',
        line_total_cents: 25000,
        menu_item_id: 'f1',
        portion: 'half',
        quantity: 2,
        unit_price_cents: 12500
      },
      {
        id: 'item-2',
        item_name: 'Chef Special',
        line_total_cents: 10000,
        menu_item_id: null,
        portion: null,
        quantity: 1,
        unit_price_cents: 10000
      }
    ],
    note: 'No onions',
    ordered_by_name: 'Kitchen Guest',
    ordered_by_phone: '9000000003',
    out_check_id: null,
    session_id: '22222222-2222-4222-8222-222222222222',
    status: 'placed',
    table_id: '1',
    total_cents: 35000,
    ...overrides
  }
}

describe('KOT printing logic', () => {
  test('builds KOT payload with table, guest, items, portions, quantities, and notes', () => {
    const payload = buildKotPayloadForOrders({
      guestName: ' Kitchen Guest ',
      orders: [order()],
      tableLabel: ' Table 1 '
    })

    expect(payload.tableLabel).toBe('Table 1')
    expect(payload.guestName).toBe('Kitchen Guest')
    expect(payload.orders[0]).toMatchObject({
      note: 'No onions',
      orderedByName: 'Kitchen Guest'
    })
    expect(payload.orders[0].items).toEqual([
      {
        name: 'Paneer Roll',
        portion: 'half',
        quantity: 2
      },
      {
        name: 'Chef Special',
        portion: null,
        quantity: 1
      }
    ])
  })

  test('KOT Bluetooth print JSON includes kitchen fields and no money fields', () => {
    const payload = buildKotPayloadForOrders({
      guestName: 'Guest',
      orders: [order()],
      tableLabel: 'Table 1'
    })
    const printJson = buildKotBluetoothPrintJson(payload)
    const contents = Object.values(printJson).map((line) => String(line.content ?? ''))

    expect(contents).toContain('KITCHEN ORDER TICKET')
    expect(contents).toContain('Table: Table 1')
    expect(contents).toContain('Note: No onions')
    expect(contents.join('\n')).not.toContain('₹')
    expect(contents.join('\n')).not.toContain('Grand total')
  })

  test('recognizes KOT payload shape', () => {
    const payload = buildKotPayloadForOrders({
      guestName: '',
      orders: [],
      tableLabel: ''
    })

    expect(payload.guestName).toBe('Guest')
    expect(payload.tableLabel).toBe('Table')
    expect(isKotPayload(payload)).toBe(true)
    expect(isKotPayload({ generatedAt: 'now' })).toBe(false)
  })
})
