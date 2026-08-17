import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin decrements an order item and removes the last item through the console', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '4',
    name: 'Edit Item Guest',
    phone: '9000000004',
    quantity: 2
  })

  await loginAdminInBrowser(page)
  await expect(page.getByText(/Edit Item Guest/)).toBeVisible()

  await expect(page.getByText('Espresso').first()).toBeVisible()
  await expect(page.getByText('Espresso x 2').first()).toBeVisible()

  await page.getByRole('button', { name: '-1' }).first().click()
  await expect(page.getByText('Order item quantity updated.')).toBeVisible()
  await expect(page.getByText('Espresso x 1').first()).toBeVisible()

  await page.getByRole('button', { name: 'Remove' }).first().click()
  await expect(page.getByRole('heading', { name: 'Remove this item?' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove item and cancel order' }).click()

  await expect(page.getByText('Last item removed and order cancelled.')).toBeVisible()
  await expect(page.getByText('Cancelled').first()).toBeVisible()
  await expect(page.getByText('Espresso x 1').filter({ visible: true })).toHaveCount(0)
})
