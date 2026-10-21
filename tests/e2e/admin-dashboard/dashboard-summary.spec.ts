import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin dashboard summarizes table sales and opens the orders drilldown', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '4',
    name: 'Dashboard Range Guest',
    phone: '9000000007',
    quantity: 2
  })

  await loginAdminInBrowser(page)
  await page.goto('/admin/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()

  await expect(page.getByText(/300\.00/).first()).toBeVisible()
  await expect(page.getByText('2 sold').first()).toBeVisible()
  await expect(page.getByText('Espresso').first()).toBeVisible()
  await expect(page.getByText(/Table sales/)).toBeVisible()
  await expect(page.getByText(/1 orders/).first()).toBeVisible()

  await expect(page.getByLabel('Hourly sales chart', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Hourly orders chart', { exact: true })).toBeVisible()
  await page.getByText('View hourly orders data', { exact: true }).click()
  const ordersData = page.getByRole('table', { name: 'Hourly orders', exact: true })
  await expect(ordersData).toBeVisible()
  await expect(ordersData.getByRole('cell', { name: '1', exact: true })).toHaveCount(1)

  await page.getByRole('button', { name: 'View orders in range' }).click()
  const ordersDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: /Orders in/ })
  })
  await expect(ordersDialog).toBeVisible()
  await expect(ordersDialog.getByText('Dashboard Range Guest').first()).toBeVisible()
  await expect(ordersDialog.getByText('Table 4').first()).toBeVisible()
  await ordersDialog.locator('details').first().click()
  await expect(ordersDialog.getByText('Qty 2').first()).toBeVisible()
})
