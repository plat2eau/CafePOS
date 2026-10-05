import { expect, test } from '@playwright/test'

import { cleanMutableData, guestTablePath, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('guest cart validation, quantity changes, and notes reach admin order details', async ({
  page
}) => {
  await page.goto(guestTablePath('3'))
  await page.getByLabel('Guest name').fill('Note Guest')
  await page.getByLabel('Phone number').fill('9000000007')
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await expect(page.getByRole('heading', { name: 'Espresso' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Place order' })).toBeHidden()

  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'View Cart' }).click()
  const cart = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Review your order' })
  })
  await expect(cart).toBeVisible()
  await expect(cart.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()

  await cart.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await expect(cart.getByText('₹300.00').filter({ visible: true }).first()).toBeVisible()
  await cart.getByRole('button', { name: 'Remove one Espresso', exact: true }).click()
  await expect(cart.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()

  await cart.getByLabel('Instructions for the cafe (optional)').fill('No sugar please')
  await cart.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/tab=orders/)
  await expect(page.getByRole('heading', { name: 'Your order has been sent' })).toBeVisible()

  await loginAdminInBrowser(page)
  await expect(page.getByText(/Note Guest/)).toBeVisible()
  await expect(page.getByText('Note: No sugar please').first()).toBeVisible()
})

test('guest can place an order with blank optional instructions on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 667 })
  await page.goto(guestTablePath('3'))
  await page.getByLabel('Guest name').fill('Blank Note Guest')
  await page.getByLabel('Phone number').fill('9000000008')
  await page.getByRole('button', { name: 'Continue to menu' }).click()
  await page.getByRole('button', { name: 'Add one Espresso', exact: true }).click()
  await page.getByRole('button', { name: 'View Cart' }).click()
  const cart = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Review your order' })
  })
  await expect(cart.getByLabel('Instructions for the cafe (optional)')).toHaveValue('')
  await expect(cart.getByRole('button', { name: 'Place order' })).toBeInViewport()
  await cart.getByRole('button', { name: 'Place order' }).click()
  await expect(page.getByRole('heading', { name: 'Your order has been sent' })).toBeVisible()
  await loginAdminInBrowser(page)
  await expect(page.getByText(/Blank Note Guest/).first()).toBeVisible()
})
