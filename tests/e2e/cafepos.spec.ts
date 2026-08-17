import { expect, test } from '@playwright/test'
import {
  cleanMutableData,
  createAdminOrder,
  createTab,
  createTableOrder,
  guestTablePath,
  loginAdminInBrowser,
  serviceBaseUrl,
  serviceLogin
} from './helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('customer table order flow places an order and shows history', async ({ page }) => {
  await page.goto(guestTablePath('1'))
  await expect(page.getByRole('heading', { name: 'Start your table order' })).toBeVisible()

  await page.getByLabel('Guest name').fill('E2E Customer')
  await page.getByLabel('Phone number').fill('9000000001')
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await expect(page.getByText('Espresso')).toBeVisible()
  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'View Cart' }).click()
  await expect(page.getByRole('heading', { name: 'Review your order' })).toBeVisible()
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/tab=orders/)
  await expect(page.getByRole('heading', { name: 'Your order has been sent' })).toBeVisible()
  await expect(page.getByText('Espresso x 1')).toBeVisible()
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()
})

test('admin sees a customer order and changes its status', async ({ page, request }) => {
  await createTableOrder(request, {
    tableId: '1',
    name: 'Status Customer',
    phone: '9000000002'
  })

  await loginAdminInBrowser(page)

  await expect(page.getByText(/Status Customer/)).toBeVisible()
  await expect(page.getByText('Espresso')).toBeVisible()
  await expect(page.getByText('Espresso x 1')).toBeVisible()
  await page.getByRole('button', { name: /to Preparing/ }).first().click()

  await expect(page.getByText('Order status updated.')).toBeVisible()
  await expect(page.getByText('Preparing').first()).toBeVisible()
})

test('admin creates a table order from the console', async ({ page }) => {
  await loginAdminInBrowser(page)

  await page.getByRole('button', { name: 'Add order' }).click()
  await expect(page.getByRole('heading', { name: 'Add order' })).toBeVisible()

  await page.getByLabel('Table', { exact: true }).click()
  await page.getByRole('option', { name: /Table 2/ }).click()
  await page.getByRole('button', { name: 'Add one Cappuccino', exact: true }).click()
  await expect(page.getByText('₹220.00').filter({ visible: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Create order' }).click()

  await expect(page.getByText('Admin order created and guest session started.')).toBeVisible()
  await expect(page.getByText(/Table 2/i).first()).toBeVisible()
  await expect(page.getByText('Cappuccino')).toBeVisible()
  await expect(page.getByText('Cappuccino x 1')).toBeVisible()
  await expect(page.getByText('₹220.00').filter({ visible: true }).first()).toBeVisible()
})

test('admin creates and closes an out check with cash', async ({ page }) => {
  await loginAdminInBrowser(page)

  await page.getByRole('button', { name: 'Add order' }).click()
  await page.getByLabel('Out check').check()
  await page.getByLabel('Name').fill('Walk-in Cash')
  await page.getByLabel('Phone number').fill('9222222222')
  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'Create order' }).click()

  await expect(page.getByText('Out check created.')).toBeVisible()
  await expect(page.getByText('Walk-in Cash (9222222222)')).toBeVisible()
  await expect(page.getByText('Espresso')).toBeVisible()
  await expect(page.getByText('Espresso x 1')).toBeVisible()

  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await page.getByRole('button', { name: /Open actions for check/ }).click()
  await page.getByRole('menuitem', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: /Settle Check/ })).toBeVisible()
  await page.getByRole('button', { name: 'Record payment' }).click()

  await expect(page.getByText('Out check closed.')).toBeVisible()
  await expect(page.getByText(/Walk-in Cash/)).toBeHidden()
})

test('tab transfer increases due and tab payment reduces it', async ({ page, request }) => {
  const accessToken = await serviceLogin(request)
  const { sessionId } = await createTableOrder(request, {
    tableId: '3',
    name: 'Tab Customer',
    phone: '9333333333'
  })
  const tabResult = await createTab(request, accessToken, {
    name: 'Tab Customer',
    phone: '9333333333'
  })

  const transferResponse = await request.post(
    `${serviceBaseUrl}/admin/tables/3/session/${sessionId}/transfer-to-tab`,
    {
      data: {
        tabAccountId: tabResult.tab.id
      },
      headers: {
        authorization: `Bearer ${accessToken}`
      }
    }
  )
  expect(transferResponse.ok()).toBeTruthy()

  await loginAdminInBrowser(page)
  await page.goto(`/admin/tabs/${tabResult.tab.id}`)
  await expect(page.getByRole('heading', { name: 'Tab Customer' })).toBeVisible()
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()
  await expect(page.getByText('Table session')).toBeVisible()

  await page.getByRole('button', { name: 'Clear tab' }).click()
  await expect(page.getByRole('heading', { name: 'Record tab payment' })).toBeVisible()
  await page.getByLabel('Payment amount').fill('50')
  await page.getByRole('button', { name: 'Record payment' }).click()

  await expect(page.getByText('Tab payment recorded.')).toBeVisible()
  await expect(page.getByText('₹100.00').filter({ visible: true }).first()).toBeVisible()
  await page.goto('/admin/orders')
  await expect(page.getByText('Tab Customer')).toBeHidden()
})
