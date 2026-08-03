import { expect, type Locator, type Page, test } from '@playwright/test'
import pg from 'pg'

import {
  cleanMutableData,
  loginAdminInBrowser
} from '../helpers'

const databaseUrl =
  process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test'

test.beforeEach(async () => {
  await cleanMutableData()
})

async function chooseSelectOption(page: Page, scope: Locator, label: string, optionName: string) {
  await scope.getByLabel(label).click()
  await page.getByRole('option', { name: optionName, exact: true }).click()
}

async function getPurchaseReferenceIdsByName(input: { itemName: string; vendorName: string }) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: false
  })

  try {
    const result = await pool.query<{ item_id: string; vendor_id: string }>(
      `
        select
          (select id from public.vendors where name = $1 limit 1) as vendor_id,
          (select id from public.purchase_items where name = $2 limit 1) as item_id
      `,
      [input.vendorName, input.itemName]
    )

    return result.rows[0]
  } finally {
    await pool.end()
  }
}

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
  await chooseSelectOption(page, purchaseDialog, 'Item', itemName)
  const { item_id: itemId, vendor_id: vendorId } = await getPurchaseReferenceIdsByName({
    itemName,
    vendorName
  })
  await purchaseDialog.getByLabel('Total price').fill('75')
  await purchaseDialog.getByRole('button', { name: 'Save purchase' }).click()
  await expect(page.getByText('Purchase saved.')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(vendorName) })).toBeVisible()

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
  await expect(page.getByRole('row', { name: new RegExp(vendorName) })).toBeVisible()

  await page.getByRole('button', { name: 'Open create menu' }).click()
  await page.getByRole('menuitem', { name: 'Add purchase' }).click()
  purchaseDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Add purchase' })
  })
  await purchaseDialog.getByLabel('Vendor').click()
  await expect(page.getByRole('option', { name: vendorName, exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await purchaseDialog.getByLabel('Item').click()
  await expect(page.getByRole('option', { name: itemName, exact: true })).toHaveCount(0)
})
