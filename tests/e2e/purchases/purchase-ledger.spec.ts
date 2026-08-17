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

async function createPurchaseReferences(page: Page, input: { itemName: string; vendorName: string }) {
  await page.evaluate(async ({ itemName, vendorName }) => {
    const [vendorResponse, itemResponse] = await Promise.all([
      fetch('/api/admin/vendors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: vendorName, phone: '9888888888', address: 'Purchase lane' })
      }),
      fetch('/api/admin/purchase-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: itemName })
      })
    ])

    if (!vendorResponse.ok || !itemResponse.ok) {
      throw new Error('Could not create purchase reference data.')
    }
  }, input)
}

async function openAddPurchaseDialog(page: Page) {
  await page.getByRole('button', { name: 'Open purchase add menu' }).click()
  await page.getByRole('menuitem', { name: 'Add purchase' }).click()
  const purchaseDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Add purchase' })
  })

  await expect(purchaseDialog).toBeVisible()
  return purchaseDialog
}

test('admin creates purchase reference data and records a validated purchase', async ({
  page
}) => {
  const suffix = Date.now().toString().slice(-6)
  const vendorName = `E2E Dairy ${suffix}`
  const itemName = `Milk ${suffix}`

  await loginAdminInBrowser(page)
  await page.goto('/admin/purchases')
  await expect(page.locator('h1').filter({ hasText: 'Purchase ledger' })).toBeVisible()
  await expect(page.getByText('No purchases')).toBeVisible()

  await createPurchaseReferences(page, { itemName, vendorName })
  await page.reload()
  const purchaseDialog = await openAddPurchaseDialog(page)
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
