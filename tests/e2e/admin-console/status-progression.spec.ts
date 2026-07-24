import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin progresses a table order through kitchen statuses', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '1',
    name: 'Kitchen Status Guest',
    phone: '9000000101'
  })

  await loginAdminInBrowser(page)
  await expect(page.getByText('Kitchen Status Guest', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Details' }).first().click()
  await expect(page.getByRole('button', { name: 'placed' }).first()).toBeDisabled()

  await page.getByRole('button', { name: 'preparing' }).first().click()
  await expect(page.getByText('Order status updated.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'preparing' }).first()).toBeDisabled()

  await page.getByRole('button', { name: 'served' }).first().click()
  await expect(page.getByText('Order status updated.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'served' }).first()).toBeDisabled()
})
