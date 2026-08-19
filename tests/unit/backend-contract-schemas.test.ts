import { describe, expect, test } from 'vitest'

import {
  addTabPaymentRequestSchema,
  cafeAccountResponseSchema,
  createOrRefreshTableSessionRequestSchema,
  createTabRequestSchema,
  placeTableOrderRequestSchema,
  serviceErrorResponseSchema,
  transferToTabRequestSchema
} from '../../packages/backend-contract/src/schemas'

describe('backend contract schemas', () => {
  test('accepts valid table session payloads', () => {
    expect(
      createOrRefreshTableSessionRequestSchema.parse({
        orderIdentity: {
          name: 'Ada Guest',
          phone: '9000000001'
        },
        providedPin: '1234'
      })
    ).toMatchObject({
      orderIdentity: {
        name: 'Ada Guest',
        phone: '9000000001'
      },
      providedPin: '1234'
    })
  })

  test('rejects invalid table session identities', () => {
    const parsed = createOrRefreshTableSessionRequestSchema.safeParse({
      orderIdentity: {
        name: '',
        phone: '9000'
      }
    })

    expect(parsed.success).toBe(false)
  })

  test('accepts valid table order payloads', () => {
    const parsed = placeTableOrderRequestSchema.safeParse({
      currentSessionId: '0bd9b275-cf5b-4062-aee0-cb5b38a0406a',
      note: 'Less sugar',
      requestedItems: [
        {
          itemId: 'c1',
          portion: null,
          quantity: 2
        }
      ],
      storedIdentity: {
        name: 'Order Guest',
        phone: '9000000002'
      },
      tableId: '1'
    })

    expect(parsed.success).toBe(true)
  })

  test('rejects empty table order item lists', () => {
    const parsed = placeTableOrderRequestSchema.safeParse({
      note: '',
      requestedItems: [],
      storedIdentity: {
        name: 'Order Guest',
        phone: '9000000002'
      },
      tableId: '1'
    })

    expect(parsed.success).toBe(false)
  })

  test('accepts valid tab transfer payloads', () => {
    expect(
      transferToTabRequestSchema.safeParse({
        tabAccountId: '3c7dbbfd-6d24-46bc-8044-494774da074f'
      }).success
    ).toBe(true)
  })

  test('rejects invalid tab and payment payloads', () => {
    expect(
      createTabRequestSchema.safeParse({
        name: 'Bad Tab',
        phone: '123'
      }).success
    ).toBe(false)
    expect(addTabPaymentRequestSchema.safeParse({ amountCents: -1 }).success).toBe(false)
  })

  test('keeps service error response shape stable', () => {
    expect(
      serviceErrorResponseSchema.parse({
        error: {
          code: 'bad_request',
          message: 'Invalid payload.',
          requestId: 'req-123'
        }
      })
    ).toEqual({
      error: {
        code: 'bad_request',
        message: 'Invalid payload.',
        requestId: 'req-123'
      }
    })
  })

  test('accepts account onboarding checklist payloads', () => {
    const parsed = cafeAccountResponseSchema.parse({
      ok: true,
      account: {
        cafeId: '265fc61c-19ec-407c-ae38-d6c5418086e9',
        cafeStatus: 'active',
        currentPeriodEndsAt: null,
        currentPeriodStartsAt: '2026-08-01T00:00:00.000Z',
        features: [],
        onboarding: {
          completedCount: 1,
          items: [
            {
              completed: true,
              key: 'tables',
              label: 'Tables',
              supportingText: 'At least one active table is ready.'
            }
          ],
          totalCount: 1
        },
        planCode: 'cafe_starter',
        planName: 'Starter',
        subscriptionStartedAt: '2026-08-01T00:00:00.000Z',
        subscriptionStatus: 'active',
        trialEndsAt: null,
        trialState: 'none',
        usage: []
      }
    })

    expect(parsed.account.onboarding.completedCount).toBe(1)
  })
})
