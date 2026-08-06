import { describe, expect, test } from 'vitest'

import {
  assertTenantHttpRateLimit,
  clearTenantHttpRateLimitBuckets
} from '../../service/src/domains/entitlements/rate-limit.js'
import { getCafeMutationBlockedMessage } from '../../service/src/domains/entitlements/service.js'

describe('cafe mutation status policy', () => {
  test('allows active, trialing, and past-due operational mutations', () => {
    for (const effectiveStatus of ['active', 'trialing', 'past_due'] as const) {
      expect(
        getCafeMutationBlockedMessage(
        {
          cafeStatus: effectiveStatus,
          effectiveStatus,
          hasActivePlan: true
        },
          'operational'
        )
      ).toBeNull()
    }
  })

  test('blocks setup and disabled operational mutations', () => {
    expect(
      getCafeMutationBlockedMessage(
        {
          cafeStatus: 'setup',
          effectiveStatus: 'setup',
          hasActivePlan: true
        },
        'operational'
      )
    ).toContain('still being set up')

    expect(
      getCafeMutationBlockedMessage(
        {
          cafeStatus: 'disabled',
          effectiveStatus: 'disabled',
          hasActivePlan: true
        },
        'operational'
      )
    ).toContain('disabled')
  })

  test('blocks staff invites while past due', () => {
    expect(
      getCafeMutationBlockedMessage(
        {
          cafeStatus: 'active',
          effectiveStatus: 'past_due',
          hasActivePlan: true
        },
        'staff_invite'
      )
    ).toContain('Staff invitations are paused')
  })
})

describe('tenant HTTP rate limit', () => {
  test('limits requests per cafe and user bucket', () => {
    clearTenantHttpRateLimitBuckets()

    for (let index = 0; index < 120; index += 1) {
      expect(
        assertTenantHttpRateLimit({
          cafeId: '11111111-1111-4111-8111-111111111111',
          userId: 'admin-user'
        })
      ).toBeNull()
    }

    expect(
      assertTenantHttpRateLimit({
        cafeId: '11111111-1111-4111-8111-111111111111',
        userId: 'admin-user'
      })
    ).toContain('Too many requests')

    expect(
      assertTenantHttpRateLimit({
        cafeId: '22222222-2222-4222-8222-222222222222',
        userId: 'admin-user'
      })
    ).toBeNull()
    expect(
      assertTenantHttpRateLimit({
        cafeId: '11111111-1111-4111-8111-111111111111',
        userId: 'another-user'
      })
    ).toBeNull()
  })
})
