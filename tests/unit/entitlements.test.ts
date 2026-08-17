import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, test } from 'vitest'

import {
  assertTenantHttpRateLimit,
  clearTenantHttpRateLimitBuckets
} from '../../service/src/domains/entitlements/rate-limit.js'
import { getCafeMutationBlockedMessage } from '../../service/src/domains/entitlements/service.js'

const pilotPlanCreationFiles = [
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

describe('subscription plan code readiness', () => {
  test('does not create new pilot plan subscriptions from defaults or fixtures', () => {
    for (const filePath of pilotPlanCreationFiles) {
      const source = readFileSync(resolve(process.cwd(), filePath), 'utf8')

      expect(source, filePath).not.toMatch(/["']pilot_(starter|growth)["']/)
    }
  })
})
