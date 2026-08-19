import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  adminHeaders,
  buildTestApp,
  cleanMutableData,
  getTestCafeId,
  loginAdmin,
  placeTableOrder,
  testAdmin,
  testCafeSlug,
  testDatabaseUrl
} from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

const supportHeaders = {
  'x-cafepos-support-key': 'integration-support-key'
}
const dayMs = 24 * 60 * 60 * 1000
let testCafeId: string

function keyedBy<T extends { key: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.key, item]))
}

function daysFromNow(days: number) {
  return new Date(Date.now() + days * dayMs).toISOString()
}

async function restoreTestCafeStatus() {
  await pool.query(
    `
      update public.cafes
      set status = 'active',
          updated_at = now()
      where id = $1
    `,
    [testCafeId]
  )
  await pool.query(
    `
      update public.cafe_subscriptions
      set plan_code = 'cafe_starter',
          status = 'active',
          trial_ends_at = null,
          current_period_starts_at = date_trunc('month', now()),
          current_period_ends_at = null,
          past_due_since = null,
          disabled_at = null,
          notes = null,
          updated_at = now()
      where cafe_id = $1
    `,
    [testCafeId]
  )
  await pool.query(
    `
      update public.cafe_entitlements
      set max_staff_users = null,
          max_active_tables = null,
          max_active_menu_categories = null,
          max_active_menu_items = null,
          monthly_service_session_limit = null,
          active_live_session_limit = null,
          websocket_connection_limit = null,
          notes = null,
          updated_at = now()
      where cafe_id = $1
    `,
    [testCafeId]
  )
  await pool.query(
    `
      update public.cafe_memberships
      set role = 'owner',
          status = 'active',
          updated_at = now()
      where cafe_id = $1
        and user_id = (
          select id
          from public.admin_users
          where email = $2
          limit 1
        )
    `,
    [testCafeId, testAdmin.email]
  )
  await pool.query(
    `
      insert into public.cafe_settings (
        cafe_id,
        display_name,
        address,
        phone,
        receipt_header,
        receipt_footer,
        upi_id,
        tax_percentage,
        service_charge_percentage,
        tax_registration_number,
        timezone
      )
      values ($1, 'CafePOS Test Cafe', null, null, 'CafePOS Test Cafe', null, null, null, null, null, 'Asia/Kolkata')
      on conflict (cafe_id) do update
      set display_name = excluded.display_name,
          address = excluded.address,
          phone = excluded.phone,
          receipt_header = excluded.receipt_header,
          receipt_footer = excluded.receipt_footer,
          upi_id = excluded.upi_id,
          tax_percentage = excluded.tax_percentage,
          service_charge_percentage = excluded.service_charge_percentage,
          tax_registration_number = excluded.tax_registration_number,
          timezone = excluded.timezone,
          updated_at = now()
    `,
    [testCafeId]
  )
  await pool.query('delete from public.cafe_feature_entitlement_overrides where cafe_id = $1', [
    testCafeId
  ])
  await pool.query('delete from public.support_customer_success where cafe_id = $1', [testCafeId])
}

describe('support console', () => {
  beforeAll(async () => {
    testCafeId = await getTestCafeId()
  })

  beforeEach(async () => {
    await cleanMutableData()
    await restoreTestCafeStatus()
  })

  afterAll(async () => {
    await restoreTestCafeStatus()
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
            id: testCafeId,
            slug: testCafeSlug,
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
        url: `/support/cafes/${testCafeId}`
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
        url: `/support/cafes/${testCafeId}/subscription`
      })
      expect(disabled.statusCode).toBe(200)
      expect(disabled.json().cafe).toMatchObject({
        cafeStatus: 'disabled',
        id: testCafeId,
        subscriptionStatus: 'disabled'
      })

      const reactivated = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          planCode: 'cafe_growth',
          status: 'active'
        },
        url: `/support/cafes/${testCafeId}/subscription`
      })
      expect(reactivated.statusCode).toBe(200)
      expect(reactivated.json().cafe).toMatchObject({
        cafeStatus: 'active',
        planCode: 'cafe_growth',
        subscriptionStatus: 'active'
      })
    } finally {
      await app.close()
    }
  })

  test('extends, expires, and converts trial subscriptions', async () => {
    const app = await buildTestApp()

    try {
      const expiringTrialEndsAt = daysFromNow(2)
      const trialing = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          notes: 'Trial extended by support.',
          planCode: 'trial_starter',
          status: 'trialing',
          trialEndsAt: expiringTrialEndsAt
        },
        url: `/support/cafes/${testCafeId}/subscription`
      })

      expect(trialing.statusCode).toBe(200)
      expect(trialing.json().cafe).toMatchObject({
        cafeStatus: 'trialing',
        planCode: 'trial_starter',
        subscriptionStatus: 'trialing',
        trialEndsAt: expiringTrialEndsAt,
        trialState: 'expiring'
      })

      const accessToken = await loginAdmin(app)
      const account = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/cafe-account'
      })

      expect(account.statusCode).toBe(200)
      expect(account.json().account).toMatchObject({
        planCode: 'trial_starter',
        subscriptionStatus: 'trialing',
        trialEndsAt: expiringTrialEndsAt,
        trialState: 'expiring'
      })

      const expiredTrialEndsAt = daysFromNow(-1)
      await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          status: 'trialing',
          trialEndsAt: expiredTrialEndsAt
        },
        url: `/support/cafes/${testCafeId}/subscription`
      })
      const expired = await app.inject({
        headers: supportHeaders,
        method: 'POST',
        url: '/support/trials/expire-due'
      })

      expect(expired.statusCode).toBe(200)
      expect(expired.json().expired).toEqual([
        expect.objectContaining({
          cafeId: testCafeId,
          planCode: 'trial_starter',
          trialEndsAt: expiredTrialEndsAt
        })
      ])

      const afterExpiry = await app.inject({
        headers: supportHeaders,
        method: 'GET',
        url: `/support/cafes/${testCafeId}`
      })

      expect(afterExpiry.json().cafe).toMatchObject({
        cafeStatus: 'past_due',
        subscriptionStatus: 'past_due',
        trialState: 'expired'
      })

      const converted = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          notes: 'Converted after trial.',
          planCode: 'cafe_growth',
          status: 'active'
        },
        url: `/support/cafes/${testCafeId}/subscription`
      })

      expect(converted.statusCode).toBe(200)
      expect(converted.json().cafe).toMatchObject({
        cafeStatus: 'active',
        planCode: 'cafe_growth',
        subscriptionStatus: 'active',
        trialEndsAt: expiredTrialEndsAt,
        trialState: 'converted'
      })
    } finally {
      await app.close()
    }
  })

  test('shows onboarding checklist from real setup and first order state', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const initial = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/cafe-account'
      })

      expect(initial.statusCode).toBe(200)
      const initialChecklist = initial.json().account.onboarding
      const initialItems = keyedBy(initialChecklist.items)

      expect(initialChecklist.totalCount).toBe(9)
      expect(initialItems.tables).toMatchObject({ completed: true })
      expect(initialItems.menuCategories).toMatchObject({ completed: true })
      expect(initialItems.menuItems).toMatchObject({ completed: true })
      expect(initialItems.receiptSettings).toMatchObject({ completed: true })
      expect(initialItems.printerSetup).toMatchObject({ completed: true })
      expect(initialItems.firstTestOrder).toMatchObject({ completed: false })

      const supportDetail = await app.inject({
        headers: supportHeaders,
        method: 'GET',
        url: `/support/cafes/${testCafeId}`
      })

      expect(supportDetail.statusCode).toBe(200)
      expect(supportDetail.json().onboarding).toMatchObject({
        totalCount: 9
      })

      await placeTableOrder(app)

      const afterOrder = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/cafe-account'
      })
      const afterOrderItems = keyedBy(afterOrder.json().account.onboarding.items)

      expect(afterOrder.statusCode).toBe(200)
      expect(afterOrderItems.firstTestOrder).toMatchObject({ completed: true })
    } finally {
      await app.close()
    }
  })

  test('updates customer success notes through support access only', async () => {
    const app = await buildTestApp()

    try {
      const accessToken = await loginAdmin(app)
      const blocked = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'PATCH',
        payload: {
          customerNotes: 'Owner asked for counter training.'
        },
        url: `/support/cafes/${testCafeId}/customer-success`
      })

      expect(blocked.statusCode).toBe(401)

      const lastContactedAt = '2026-08-18T10:00:00.000Z'
      const updated = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          customerNotes: 'Owner asked for counter training.',
          hardwareSetupStatus: 'planned',
          internalOwner: 'Akhilesh',
          lastContactedAt,
          onboardingStatus: 'in_progress',
          renewalRisk: true
        },
        url: `/support/cafes/${testCafeId}/customer-success`
      })

      expect(updated.statusCode).toBe(200)
      expect(updated.json().customerSuccess).toMatchObject({
        customerNotes: 'Owner asked for counter training.',
        hardwareSetupStatus: 'planned',
        internalOwner: 'Akhilesh',
        lastContactedAt,
        onboardingStatus: 'in_progress',
        renewalRisk: true
      })

      const detail = await app.inject({
        headers: supportHeaders,
        method: 'GET',
        url: `/support/cafes/${testCafeId}`
      })

      expect(detail.statusCode).toBe(200)
      expect(detail.json().customerSuccess).toMatchObject({
        customerNotes: 'Owner asked for counter training.',
        hardwareSetupStatus: 'planned',
        onboardingStatus: 'in_progress',
        renewalRisk: true
      })

      const cleared = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          customerNotes: null,
          hardwareSetupStatus: 'ready',
          internalOwner: null,
          onboardingStatus: 'ready',
          renewalRisk: false
        },
        url: `/support/cafes/${testCafeId}/customer-success`
      })

      expect(cleared.statusCode).toBe(200)
      expect(cleared.json().customerSuccess).toMatchObject({
        customerNotes: null,
        hardwareSetupStatus: 'ready',
        internalOwner: null,
        onboardingStatus: 'ready',
        renewalRisk: false
      })
    } finally {
      await app.close()
    }
  })

  test('updates entitlement overrides and reflects them in account usage', async () => {
    const app = await buildTestApp()

    try {
      const updated = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          features: {
            csvExports: false
          },
          limits: {
            maxActiveTables: 2,
            monthlyServiceSessionLimit: 3
          },
          notes: 'Temporary pilot upgrade.'
        },
        url: `/support/cafes/${testCafeId}/entitlements`
      })
      expect(updated.statusCode).toBe(200)
      expect(updated.json().entitlements).toMatchObject({
        maxActiveTables: 2,
        monthlyServiceSessionLimit: 3,
        notes: 'Temporary pilot upgrade.'
      })
      const updatedFeatures = keyedBy(updated.json().entitlements.features)
      expect(updatedFeatures.csvExports).toMatchObject({
        enabled: false,
        source: 'override'
      })

      const accessToken = await loginAdmin(app)
      const account = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/cafe-account'
      })

      expect(account.statusCode).toBe(200)
      const usageByKey = keyedBy(account.json().account.usage)
      const featuresByKey = keyedBy(account.json().account.features)

      expect(usageByKey.tables).toMatchObject({
        enforcement: 'hard',
        limit: 2
      })
      expect(usageByKey.serviceSessions).toMatchObject({
        blockAt: 4,
        enforcement: 'soft',
        limit: 3
      })
      expect(featuresByKey.csvExports).toMatchObject({
        enabled: false,
        source: 'override'
      })

      const blockedExport = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/exports/orders.csv'
      })

      expect(blockedExport.statusCode).toBe(403)
      expect(blockedExport.json().error.message).toContain('CSV exports')

      const cleared = await app.inject({
        headers: supportHeaders,
        method: 'PATCH',
        payload: {
          features: {
            csvExports: null
          },
          limits: {
            maxActiveTables: null
          },
          notes: null
        },
        url: `/support/cafes/${testCafeId}/entitlements`
      })

      expect(cleared.statusCode).toBe(200)
      expect(cleared.json().entitlements).toMatchObject({
        maxActiveTables: null,
        monthlyServiceSessionLimit: 3,
        notes: null
      })
      const clearedFeatures = keyedBy(cleared.json().entitlements.features)
      expect(clearedFeatures.csvExports).toMatchObject({
        enabled: true,
        source: 'plan'
      })

      const allowedExport = await app.inject({
        headers: adminHeaders(accessToken),
        method: 'GET',
        url: '/admin/exports/orders.csv'
      })

      expect(allowedExport.statusCode).toBe(200)
      expect(allowedExport.headers['content-type']).toContain('text/csv')
    } finally {
      await app.close()
    }
  })
})
