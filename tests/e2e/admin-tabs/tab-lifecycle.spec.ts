import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin creates a tab, transfers a table charge, and clears it with payments', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '2',
    name: 'Lifecycle Tab Guest',
    phone: '9000000202'
  })

  await loginAdminInBrowser(page)
  await page.goto('/admin/tabs')
  await expect(page.getByRole('heading', { name: 'Customer tabs' })).toBeVisible()
  await page.getByRole('button', { name: 'New tab' }).click()
  await expect(page.getByRole('heading', { name: 'Create tab account' })).toBeVisible()
  await page.getByLabel('Name').fill('Lifecycle Tab Guest')
  await page.getByLabel('Phone number').fill('9000000202')
  await page.getByRole('button', { name: 'Create tab' }).click()
  await expect(page.getByText('Tab account created.')).toBeVisible()
  await page.getByRole('link', { name: /Lifecycle Tab Guest/ }).click()
  await expect(page.getByRole('heading', { name: 'Lifecycle Tab Guest' })).toBeVisible()
  await expect(page.getByText('No charges have been transferred yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clear tab' })).toBeDisabled()

  const tabUrl = page.url()
  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await page.getByRole('button', { name: 'Open actions for Table 2' }).click()
  await page.getByRole('menuitem', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Transfer to tab' }).click()
  const transferDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Move Table 2 to a tab' })
  })
  await transferDialog.getByLabel('Find tab').fill('Lifecycle Tab Guest')
  await transferDialog.getByRole('radio', { name: /Lifecycle Tab Guest/ }).click()
  await transferDialog.getByRole('button', { name: 'Transfer to tab' }).click()
  await expect(page.getByText('Table session transferred to tab.')).toBeVisible()

  await page.goto(tabUrl)
  await expect(page.getByText('Table session - 1 order')).toBeVisible()
  await expect(page.getByText(/150\.00/).first()).toBeVisible()

  await page.getByRole('button', { name: 'Clear tab' }).click()
  const paymentDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Record tab payment' })
  })
  await paymentDialog.getByLabel('Payment amount').fill('50')
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByText('Tab payment recorded.')).toBeVisible()
  await expect(page.getByText(/100\.00/).first()).toBeVisible()

  await page.getByRole('button', { name: 'Clear tab' }).click()
  await paymentDialog.getByLabel('Payment amount').fill('100')
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByText('Tab payment recorded.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clear tab' })).toBeDisabled()
  await expect(page.getByText(/50\.00/).first()).toBeVisible()
})
