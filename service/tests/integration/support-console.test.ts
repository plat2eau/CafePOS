import pg from 'pg'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  loginAdmin,
  testDatabaseUrl
} from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const defaultCafeId = '11111111-1111-4111-8111-111111111111'
const supportHeaders = {
  'x-cafepos-support-key': 'integration-support-key'
}

async function restoreDefaultCafeStatus() {
  await pool.query(
    `
      update public.cafes
      set status = 'active',
          updated_at = now()
      where id = $1
    `,
    [defaultCafeId]
  )
  await pool.query(
    `
      update public.cafe_subscriptions
      set plan_code = 'pilot_starter',
          status = 'active',
          past_due_since = null,
          disabled_at = null,
          notes = null,
          updated_at = now()
      where cafe_id = $1
    `,
    [defaultCafeId]
  )
}

describe('support console', () => {
  beforeEach(async () => {
    await cleanMutableData()
    await restoreDefaultCafeStatus()
  })

  afterAll(async () => {
    await restoreDefaultCafeStatus()
    await pool.end()
  })

  test('requires the separate support key instead of cafe admin membership', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const missingKey = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/support/cafes'
      })
      const withKey = await app.inject({
        headers: supportHeaders,
        method: 'GET',
        url: '/support/cafes'
      })

      expect(missingKey.statusCode).toBe(401)
      expect(withKey.statusCode).toBe(200)
      expect(withKey.json().cafes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: defaultCafeId,
            slug: 'default',
            subscriptionStatus: 'active'
          })
        ])
      )
    } finally {
      await app.close()
    }
  })

  test('shows cafe details and can disable and reactivate a cafe', async () => {
    const app = await buildTestApp()

    try {
      const detail = await app.inject({
        headers: supportHeaders,
        method: 'GET',
        url: `/support/cafes/${defaultCafeId}`
      })
      expect(detail.statusCode).toBe(200)
      expect(detail.json().users).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            email: 'admin.test@cafepos.local',
            membershipStatus: 'active'
          })
        ])
      )

      const disabled = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          notes: 'Pilot paused by support.',
          status: 'disabled'
        },
        url: `/support/cafes/${defaultCafeId}/subscription`
      })
      expect(disabled.statusCode).toBe(200)
      expect(disabled.json().cafe).toMatchObject({
        cafeStatus: 'disabled',
        id: defaultCafeId,
        subscriptionStatus: 'disabled'
      })

      const reactivated = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          planCode: 'pilot_growth',
          status: 'active'
        },
        url: `/support/cafes/${defaultCafeId}/subscription`
      })
      expect(reactivated.statusCode).toBe(200)
      expect(reactivated.json().cafe).toMatchObject({
        cafeStatus: 'active',
        planCode: 'pilot_growth',
        subscriptionStatus: 'active'
      })
    } finally {
      await app.close()
    }
  })
})
