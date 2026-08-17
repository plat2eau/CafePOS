import { expect, test } from '@playwright/test'

import { cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin adds a second order to an existing out check', async ({ page }) => {
  await loginAdminInBrowser(page)

  await page.getByRole('button', { name: 'Add order' }).click()
  await page.getByLabel('Out check').check()
  await page.getByLabel('Name').fill('Repeat Walk-in')
  await page.getByLabel('Phone number').fill('9666666666')
  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'Create order' }).click()

  await expect(page.getByText('Out check created.')).toBeVisible()

  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await page
    .locator('article')
    .filter({ hasText: 'Repeat Walk-in' })
    .getByRole('button', { name: 'Add order' })
    .click()
  await expect(page.getByRole('heading', { name: 'Add order' })).toBeVisible()
  await expect(page.getByText('Existing out check')).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveValue('Repeat Walk-in')
  await page.getByRole('button', { name: 'Add one Cappuccino', exact: true }).click()
  await page.getByRole('button', { name: 'Add order to check' }).click()

  await expect(page.getByText('Order added to out check.')).toBeVisible()
  const outCheckCard = page.locator('article').filter({ hasText: 'Repeat Walk-in' }).last()
  await expect(outCheckCard).toBeVisible()
  await expect(outCheckCard.getByText('2', { exact: true })).toBeVisible()
  await expect(outCheckCard.getByText('₹370')).toBeVisible()
})
