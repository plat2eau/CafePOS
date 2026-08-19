import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, test } from 'vitest'

import {
  assertTenantHttpRateLimit,
  clearTenantHttpRateLimitBuckets
} from '../../service/src/domains/entitlements/rate-limit.js'
import { getServiceSessionBlockAt } from '../../service/src/domains/entitlements/resource-usage.js'
import { getCafeMutationBlockedMessage } from '../../service/src/domains/entitlements/service.js'
import {
  getTrialEndsAt,
  getTrialPeriodStartsAt,
  getTrialState
} from '../../service/src/domains/subscriptions/trials.js'

const retiredPlanCreationFiles = [
  'service/src/db/cli.ts',
  'service/src/domains/support-console/repository.ts',
  'service/tests/integration/tenant-fixtures.ts',
  'service/tests/integration/entitlement-status-gate.test.ts',
  'service/tests/integration/support-console.test.ts'
]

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
    const cafeA = 'unit-cafe-a'
    const cafeB = 'unit-cafe-b'

    for (let index = 0; index < 120; index += 1) {
      expect(
        assertTenantHttpRateLimit({
          cafeId: cafeA,
          userId: 'admin-user'
        })
      ).toBeNull()
    }

    expect(
      assertTenantHttpRateLimit({
        cafeId: cafeA,
        userId: 'admin-user'
      })
    ).toContain('Too many requests')

    expect(
      assertTenantHttpRateLimit({
        cafeId: cafeB,
        userId: 'admin-user'
      })
    ).toBeNull()
    expect(
      assertTenantHttpRateLimit({
        cafeId: cafeA,
        userId: 'another-user'
      })
    ).toBeNull()
  })
})

describe('service session grace policy', () => {
  test('blocks at the recommended plan grace thresholds', () => {
    expect(getServiceSessionBlockAt(500)).toBe(600)
    expect(getServiceSessionBlockAt(2000)).toBe(2400)
    expect(getServiceSessionBlockAt(5000)).toBe(6000)
  })
})

describe('trial lifecycle policy', () => {
  const now = new Date('2026-08-18T00:00:00.000Z')

  test('computes default trial end dates from the start date', () => {
    expect(getTrialEndsAt(14, now)).toBe('2026-09-01T00:00:00.000Z')
  })

  test('keeps retroactive trial periods valid', () => {
    expect(
      getTrialPeriodStartsAt('2026-08-17T00:00:00.000Z', now)
    ).toBe('2026-08-03T00:00:00.000Z')
  })

  test('classifies active, expiring, expired, and converted trials', () => {
    expect(
      getTrialState(
        {
          planCode: 'trial_starter',
          status: 'trialing',
          trialEndsAt: '2026-08-22T00:00:00.000Z'
        },
        now
      )
    ).toBe('active')
    expect(
      getTrialState(
        {
          planCode: 'trial_starter',
          status: 'trialing',
          trialEndsAt: '2026-08-20T00:00:00.000Z'
        },
        now
      )
    ).toBe('expiring')
    expect(
      getTrialState(
        {
          planCode: 'trial_starter',
          status: 'past_due',
          trialEndsAt: '2026-08-17T00:00:00.000Z'
        },
        now
      )
    ).toBe('expired')
    expect(
      getTrialState(
        {
          planCode: 'standard',
          status: 'active',
          trialEndsAt: '2026-08-17T00:00:00.000Z'
        },
        now
      )
    ).toBe('converted')
  })
})

describe('subscription plan code readiness', () => {
  test('does not create retired plan subscriptions from defaults or fixtures', () => {
    for (const filePath of retiredPlanCreationFiles) {
      const source = readFileSync(resolve(process.cwd(), filePath), 'utf8')

      expect(source, filePath).not.toMatch(/["'](?:pilot_(starter|growth)|cafe_(starter|growth|pro))["']/)
    }
  })
})
