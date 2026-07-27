import { describe, expect, test } from 'vitest'

import { createKotToken, verifyKotToken } from '../../app/src/lib/kot-print-server'
import { createReceiptToken, verifyReceiptToken } from '../../app/src/lib/receipt-print-server'

const cafeId = '44444444-4444-4444-8444-444444444444'

function decodeEnvelope(token: string) {
  const [encodedEnvelope] = token.split('.')

  return JSON.parse(Buffer.from(encodedEnvelope, 'base64url').toString('utf8')) as {
    cafeId?: string
  }
}

describe('print token tenant scope', () => {
  test('signs receipt tokens with cafe identity', () => {
    process.env.PRINT_TOKEN_SECRET = 'unit-test-print-secret'
    const payload = {
      generatedAt: '2026-07-22T10:00:00.000Z',
      guestName: 'Guest',
      orders: [],
      subtotalCents: 0,
      discountPercentage: null,
      discountAmountCents: null,
      grandTotalCents: 0
    }
    const token = createReceiptToken(payload, { cafeId })

    expect(decodeEnvelope(token).cafeId).toBe(cafeId)
    expect(verifyReceiptToken(token)).toEqual(payload)
  })

  test('signs KOT tokens with cafe identity', () => {
    process.env.PRINT_TOKEN_SECRET = 'unit-test-print-secret'
    const payload = {
      generatedAt: '2026-07-22T10:00:00.000Z',
      tableLabel: 'Table 1',
      guestName: 'Guest',
      orders: []
    }
    const token = createKotToken(payload, { cafeId })

    expect(decodeEnvelope(token).cafeId).toBe(cafeId)
    expect(verifyKotToken(token)).toEqual(payload)
  })
})
