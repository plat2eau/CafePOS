import { expect, test } from '@playwright/test'

import { cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin adds a second order to an existing out check', async ({ page }) => {
  await loginAdminInBrowser(page)

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add order' }).click()
  await page.getByLabel('Out check').check()
  await page.getByLabel('Name').fill('Repeat Walk-in')
  await page.getByLabel('Phone number').fill('9666666666')
  await page.getByRole('button', { name: 'Add one Espresso' }).click()
  await page.getByRole('button', { name: 'Create order' }).click()

  await expect(page.getByText('Out check created.')).toBeVisible()
  await expect(page.getByText('Repeat Walk-in', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: /Open actions for check/ }).click()
  await page.getByRole('menuitem', { name: 'Add order' }).click()
  await expect(page.getByRole('heading', { name: 'Add order' })).toBeVisible()
  await expect(page.getByText('Existing out check')).toBeVisible()
  await expect(page.getByLabel('Name')).toHaveValue('Repeat Walk-in')
  await page.getByRole('button', { name: 'Add one Cappuccino' }).click()
  await page.getByRole('button', { name: 'Add order to check' }).click()

  await expect(page.getByText('Order added to out check.')).toBeVisible()
  await expect(page.getByText('Repeat Walk-in', { exact: true })).toBeVisible()
  await expect(page.getByText('2 orders')).toBeVisible()
  await page.getByRole('button', { name: 'Details' }).first().click()
  await expect(page.getByText('Espresso x 1').first()).toBeVisible()
  await expect(page.getByText('Cappuccino x 1').first()).toBeVisible()
})
