import { expect, test } from '@playwright/test'

import { cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('dashboard date filter falls back when the selected range is invalid', async ({
  page
}) => {
  await loginAdminInBrowser(page)
  await page.goto('/admin/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()

  await page.getByRole('textbox', { name: 'From' }).fill('2026-07-24')
  await page.getByRole('textbox', { name: 'To' }).fill('2026-07-23')
  await page.getByRole('button', { name: 'Apply' }).click()

  await expect(page).toHaveURL(/\/admin\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  await expect(page.getByText('Checks in selected range')).toBeVisible()
})
