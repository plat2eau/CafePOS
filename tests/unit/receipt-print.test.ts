import { describe, expect, test } from 'vitest'

import {
  buildBluetoothPrintJson,
  buildReceiptPayload,
  buildReceiptPayloadForOrders,
  buildReceiptQrValue,
  getReceiptDiscountLabel,
  isReceiptPayload
} from '../../app/src/lib/receipt-print'

type TestOrder = Parameters<typeof buildReceiptPayloadForOrders>[0]['orders'][number]

function order(overrides: Partial<TestOrder> = {}): TestOrder {
  return {
    created_at: '2026-07-22T10:00:00.000Z',
    guest_name: 'Guest',
    id: '11111111-1111-4111-8111-111111111111',
    items: [
      {
        id: 'item-1',
        item_name: 'Espresso',
        line_total_cents: 15000,
        menu_item_id: 'c1',
        portion: null,
        quantity: 1,
        unit_price_cents: 15000
      }
    ],
    note: null,
    ordered_by_name: 'Ada',
    ordered_by_phone: '9000000001',
    out_check_id: null,
    session_id: '22222222-2222-4222-8222-222222222222',
    status: 'placed',
    table_id: '1',
    total_cents: 15000,
    ...overrides
  }
}

describe('receipt printing logic', () => {
  test('builds receipt totals and excludes cancelled orders', () => {
    const payload = buildReceiptPayloadForOrders({
      guestName: ' Ada ',
      orders: [
        order({ total_cents: 15000 }),
        order({
          id: '33333333-3333-4333-8333-333333333333',
          status: 'cancelled',
          total_cents: 22000
        })
      ]
    })

    expect(payload.guestName).toBe('Ada')
    expect(payload.orders).toHaveLength(1)
    expect(payload.subtotalCents).toBe(15000)
    expect(payload.grandTotalCents).toBe(15000)
  })

  test('applies percentage discounts before amount discounts', () => {
    const payload = buildReceiptPayloadForOrders({
      discountAmountCents: 5000,
      discountPercentage: 10,
      guestName: 'Guest',
      orders: [order({ total_cents: 20000 })]
    })

    expect(payload.discountAmountCents).toBe(2000)
    expect(payload.grandTotalCents).toBe(18000)
    expect(getReceiptDiscountLabel(payload)).toBe('Discount (10%)')
  })

  test('caps amount discounts at subtotal', () => {
    const payload = buildReceiptPayloadForOrders({
      discountAmountCents: 50000,
      guestName: 'Guest',
      orders: [order({ total_cents: 15000 })]
    })

    expect(payload.discountAmountCents).toBe(15000)
    expect(payload.grandTotalCents).toBe(0)
    expect(getReceiptDiscountLabel(payload)).toBe('Discount')
  })

  test('returns null when building a session receipt without an active session', () => {
    expect(buildReceiptPayload({ activeSession: null, recentOrders: [] })).toBeNull()
  })

  test('builds UPI QR values and Bluetooth print JSON', () => {
    const payload = buildReceiptPayloadForOrders({
      guestName: 'Guest',
      orders: [order()],
      receiptSettings: {
        upiId: 'cafe@exampleupi'
      }
    })
    const qrValue = buildReceiptQrValue(payload)
    const printJson = buildBluetoothPrintJson(payload)

    expect(qrValue).toContain('upi://pay?')
    expect(qrValue).toContain('am=150.00')
    expect(Object.values(printJson).some((line) => line.content === 'Grand total  ₹150.00')).toBe(true)
    expect(isReceiptPayload(payload)).toBe(true)
  })
  test('does not build a UPI QR value when UPI ID is missing', () => {
    const payload = buildReceiptPayloadForOrders({
      guestName: 'Guest',
      orders: [order()]
    })
    const printJson = buildBluetoothPrintJson(payload)

    expect(buildReceiptQrValue(payload)).toBeNull()
    expect(Object.values(printJson).some((line) => line.type === 3)).toBe(false)
  })
})
