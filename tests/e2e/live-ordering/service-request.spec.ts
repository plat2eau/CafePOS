import { expect, test } from '@playwright/test'

import { cleanMutableData, guestTablePath, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('guest payment request appears in the admin active service details', async ({ page }) => {
  await page.goto(guestTablePath('2'))
  await page.getByLabel('Guest name').fill('Service Guest')
  await page.getByLabel('Phone number').fill('9000000003')
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await page.getByRole('button', { name: 'Call server' }).click()
  await page.getByLabel('Note for the staff').fill('Card machine please')
  await page.getByRole('button', { name: 'Request payment' }).click()

  await expect(page.getByText('The staff has been called for payment.')).toBeVisible()

  await loginAdminInBrowser(page)
  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  const tableCard = page.locator('article').filter({ hasText: 'Service Guest' }).last()
  await expect(tableCard).toBeVisible()
  await expect(tableCard.getByText('1', { exact: true })).toBeVisible()
})
