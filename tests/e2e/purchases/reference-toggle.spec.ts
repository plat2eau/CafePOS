import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('inactive purchase vendors and items stay in history but leave new purchase choices', async ({
  page
}) => {
  const suffix = Date.now().toString().slice(-6)
  const vendorName = `Toggle Vendor ${suffix}`
  const itemName = `Toggle Item ${suffix}`

  await loginAdminInBrowser(page)
  await page.goto('/admin/purchases')
  await expect(page.locator('h1').filter({ hasText: 'Purchases' })).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add vendor' }).click()
  await page.getByPlaceholder('Vendor name').fill(vendorName)
  await page.getByRole('button', { name: 'Add vendor' }).click()
  await expect(page.getByText('Vendor added.')).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add item' }).click()
  await page.getByPlaceholder('Item name').fill(itemName)
  await page.getByRole('button', { name: 'Add item' }).click()
  await expect(page.getByText('Purchase item added.')).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add purchase' }).click()
  let purchaseDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Add purchase' })
  })
  await purchaseDialog.getByLabel('Item').selectOption({ label: itemName })
  const vendorId = await purchaseDialog.getByLabel('Vendor').inputValue()
  const itemId = await purchaseDialog.getByLabel('Item').inputValue()
  await purchaseDialog.getByLabel('Total price').fill('75')
  await purchaseDialog.getByRole('button', { name: 'Save purchase' }).click()
  await expect(page.getByText('Purchase saved.')).toBeVisible()
  await expect(page.getByRole('heading', { name: vendorName })).toBeVisible()

  await page.evaluate(
    async ({ itemId, vendorId }) => {
      const [vendorResponse, itemResponse] = await Promise.all([
        fetch(`/api/admin/vendors/${vendorId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: false })
        }),
        fetch(`/api/admin/purchase-items/${itemId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: false })
        })
      ])

      if (!vendorResponse.ok || !itemResponse.ok) {
        throw new Error('Could not deactivate purchase reference data.')
      }
    },
    { itemId, vendorId }
  )
  await page.reload()
  await expect(page.getByRole('switch', { name: `Reactivate ${vendorName}` })).toBeVisible()
  await expect(page.getByRole('switch', { name: `Reactivate ${itemName}` })).toBeVisible()
  await expect(page.getByRole('heading', { name: vendorName })).toBeVisible()
  await expect(page.getByText(new RegExp(`${itemName} - 1 pcs -`))).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add purchase' }).click()
  purchaseDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Add purchase' })
  })
  await expect(purchaseDialog.getByLabel('Vendor').locator('option', { hasText: vendorName })).toHaveCount(0)
  await expect(purchaseDialog.getByLabel('Item').locator('option', { hasText: itemName })).toHaveCount(0)
})
