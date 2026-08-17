import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTabDirect,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin transfers an out check to a tab through the settlement dialog', async ({ page }) => {
  const tabResult = await createTabDirect({
    name: 'Out Tab Guest',
    phone: '9888888888'
  })

  await loginAdminInBrowser(page)
  await page.getByRole('button', { name: 'Add order' }).click()
  await page.getByLabel('Out check').check()
  await page.getByLabel('Name').fill('Out Tab Guest')
  await page.getByLabel('Phone number').fill('9888888888')
  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'Create order' }).click()

  await expect(page.getByText('Out check created.')).toBeVisible()
  await expect(page.getByText(/Out Tab Guest/).first()).toBeVisible()

  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await page.getByRole('button', { name: /Open actions for check/ }).click()
  await page.getByRole('menuitem', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: /Settle Check/ })).toBeVisible()
  await page.getByRole('button', { name: 'Transfer to tab' }).click()

  const transferDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: /Move Check .* to a tab/ })
  })
  await expect(transferDialog).toBeVisible()
  await transferDialog.getByLabel('Find tab').fill('Out Tab Guest')
  await transferDialog.getByRole('radio', { name: /Out Tab Guest/ }).click()
  await transferDialog.getByRole('button', { name: 'Transfer to tab' }).click()

  await expect(page.getByText('Out check transferred to tab.')).toBeVisible()
  await expect(page.getByText(/Out Tab Guest/)).toBeHidden()

  await page.goto(`/admin/tabs/${tabResult.tab.id}`)
  await expect(page.getByRole('heading', { name: 'Out Tab Guest' })).toBeVisible()
  await expect(page.getByText('Out check')).toBeVisible()
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()
})
