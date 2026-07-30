import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin clears a table with cash payment through the settlement dialog', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '5',
    name: 'Cash Clear Guest',
    phone: '9000000005'
  })

  await loginAdminInBrowser(page)
  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await expect(page.getByText(/Cash Clear Guest/)).toBeVisible()

  await page.getByRole('button', { name: 'Open actions for Table 5' }).click()
  await page.getByRole('menuitem', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: 'Settle Table 5' })).toBeVisible()
  await page.getByRole('button', { name: 'Record cash payment' }).click()

  await expect(page.getByText('Table session cleared.')).toBeVisible()
  await expect(page.getByText(/Cash Clear Guest/)).toBeHidden()
})
