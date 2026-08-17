import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { adminHeaders, buildTestApp, cleanMutableData, loginAdmin, testCafeSlug } from '../helpers.js'

describe('live ordering service requests', () => {
  let app: FastifyInstance
  let accessToken: string

  beforeAll(async () => {
    app = await buildTestApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await cleanMutableData()
    accessToken = await loginAdmin(app)
  })

  test('does not create a service request without an active table session', async () => {
    const response = await app.inject({
      method: 'POST',
      payload: {
        note: 'Need help',
        requestType: 'assistance'
      },
      url: `/c/${testCafeSlug}/tables/3/service-requests`
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      ok: false,
      message: 'Start your table session before requesting help.'
    })

    const overview = await app.inject({
      headers: adminHeaders(accessToken),
      method: 'GET',
      url: '/admin/overview'
    })

    expect(overview.json().serviceRequests).toEqual([])
  })
})
