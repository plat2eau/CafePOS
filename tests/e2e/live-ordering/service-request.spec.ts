import { expect, test } from '@playwright/test'

import { cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('guest payment request appears in the admin active service details', async ({ page }) => {
  await page.goto('/table/2')
  await page.getByLabel('Guest name').fill('Service Guest')
  await page.getByLabel('Phone number').fill('9000000003')
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await expect(page.getByText('Call the server')).toBeVisible()
  await page.getByRole('button', { name: 'Call server' }).click()
  await page.getByLabel('Note for the staff').fill('Card machine please')
  await page.getByRole('button', { name: 'Request payment' }).click()

  await expect(page.getByText('The staff has been called for payment.')).toBeVisible()

  await loginAdminInBrowser(page)
  await expect(page.getByText('Service Guest', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Details' }).first().click()
  await expect(page.getByText('Payment requested')).toBeVisible()
  await expect(page.getByText('Note: Card machine please')).toBeVisible()
})
