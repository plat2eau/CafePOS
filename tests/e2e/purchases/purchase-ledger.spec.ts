import { expect, type Locator, type Page, test } from '@playwright/test'

import {
  cleanMutableData,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

async function chooseSelectOption(page: Page, scope: Locator, label: string, optionName: string) {
  await scope.getByLabel(label).click()
  await page.getByRole('option', { name: optionName, exact: true }).click()
}

test('admin creates purchase reference data and records a validated purchase', async ({
  page
}) => {
  const suffix = Date.now().toString().slice(-6)
  const vendorName = `E2E Dairy ${suffix}`
  const itemName = `Milk ${suffix}`

  await loginAdminInBrowser(page)
  await page.goto('/admin/purchases')
  await expect(page.locator('h1').filter({ hasText: 'Purchases' })).toBeVisible()
  await expect(page.getByText('No purchases recorded yet.')).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add vendor' }).click()
  await expect(page.getByRole('heading', { name: 'Add vendor' })).toBeVisible()
  await page.getByPlaceholder('Vendor name').fill(vendorName)
  await page.getByPlaceholder('Phone').fill('9888888888')
  await page.getByPlaceholder('Address').fill('Purchase lane')
  await page.getByRole('button', { name: 'Add vendor' }).click()
  await expect(page.getByText('Vendor added.')).toBeVisible()
  await expect(page.getByText(`${vendorName} - 9888888888`)).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add item' }).click()
  await expect(page.getByRole('heading', { name: 'Add item' })).toBeVisible()
  await page.getByPlaceholder('Item name').fill(itemName)
  await page.getByRole('button', { name: 'Add item' }).click()
  await expect(page.getByText('Purchase item added.')).toBeVisible()
  await expect(page.getByText(itemName, { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add purchase' }).click()
  const purchaseDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Add purchase' })
  })
  await expect(purchaseDialog).toBeVisible()
  await chooseSelectOption(page, purchaseDialog, 'Item', itemName)
  await purchaseDialog.getByLabel('Invoice').fill(`INV-${suffix}`)
  await chooseSelectOption(page, purchaseDialog, 'Payment status', 'paid')
  await chooseSelectOption(page, purchaseDialog, 'Payment method', 'cash')
  await purchaseDialog.getByLabel('Bought qty').fill('0')
  await purchaseDialog.getByLabel('Total price').fill('120')
  await purchaseDialog.getByRole('button', { name: 'Save purchase' }).click()
  await expect(page.getByText('Line quantities must be greater than zero.')).toBeVisible()

  await purchaseDialog.getByLabel('Bought qty').fill('12')
  await purchaseDialog.getByLabel('Total price').fill('120')
  await purchaseDialog.getByLabel('Tax').fill('5')
  await purchaseDialog.getByLabel('Discount').fill('10')
  await purchaseDialog.getByLabel('Notes').fill('Morning stock')
  await purchaseDialog.getByRole('button', { name: 'Save purchase' }).click()

  await expect(page.getByText('Purchase saved.')).toBeVisible()
  const ledgerRow = page.getByRole('row', { name: new RegExp(`${vendorName}.*Invoice INV-${suffix}`) })
  await expect(ledgerRow).toBeVisible()
  await expect(ledgerRow.getByText('paid')).toBeVisible()
  await expect(ledgerRow.getByText(/115\.00/)).toBeVisible()
})
