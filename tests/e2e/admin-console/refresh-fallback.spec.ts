import { expect, test } from '@playwright/test'
import { cleanMutableData, createTableOrder, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin recovers missed orders through HTTP without duplicate notices', async ({ page, request }) => {
  // Accept the browser connection without forwarding it to the service, so no
  // overview-changed events can reach the admin.
  await page.routeWebSocket('**/*', () => {})
  await page.clock.install()
  await loginAdminInBrowser(page)
  await expect(page.getByText('Fallback Guest placed an order', { exact: true })).toHaveCount(0)

  await createTableOrder(request, { tableId: '1', name: 'Fallback Guest' })
  const firstRefresh = page.waitForResponse((response) =>
    response.url().endsWith('/api/admin/overview') && response.ok()
  )
  await page.clock.runFor(30_000)
  await firstRefresh
  await expect(page.getByText('Fallback Guest placed an order', { exact: true })).toHaveCount(1)
  await expect(page.getByText(/Fallback Guest/).first()).toBeVisible()

  const secondRefresh = page.waitForResponse((response) =>
    response.url().endsWith('/api/admin/overview') && response.ok()
  )
  await page.clock.runFor(30_000)
  await secondRefresh
  await expect(page.getByText('Fallback Guest placed an order', { exact: true })).toHaveCount(1)
})
