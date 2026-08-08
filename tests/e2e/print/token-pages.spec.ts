import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

import { cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('KOT token opens print page and invalid token is rejected', async ({ page }) => {
  await loginAdminInBrowser(page)

  const response = await page.request.post('/api/admin/print/kot-token', {
    data: {
      payload: {
        generatedAt: new Date().toISOString(),
        tableLabel: 'Table 1',
        guestName: 'Print Guest',
        orders: [
          {
            id: randomUUID(),
            createdAt: new Date().toISOString(),
            note: 'Less sugar',
            orderedByName: 'Print Guest',
            items: [
              {
                name: 'Espresso',
                portion: null,
                quantity: 2
              }
            ]
          }
        ]
      }
    }
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()

  await page.goto(body.kotUrl)
  await expect(page.getByRole('heading', { name: 'OrderDesk' })).toBeVisible()
  await expect(page.getByText('Kitchen Order Ticket')).toBeVisible()
  await expect(page.getByText('Print Guest', { exact: true })).toBeVisible()
  await expect(page.getByText('Espresso')).toBeVisible()
  await expect(page.getByText('Note: Less sugar')).toBeVisible()

  await page.goto('/print/kot?token=not-a-real-token')
  await expect(page.getByText('Kitchen Order Ticket')).toBeHidden()
})

test('receipt token opens print page and invalid token is rejected', async ({ page }) => {
  await loginAdminInBrowser(page)

  const response = await page.request.post('/api/admin/print/receipt-token', {
    data: {
      payload: {
        generatedAt: new Date().toISOString(),
        guestName: 'Receipt Guest',
        subtotalCents: 30000,
        discountPercentage: null,
        discountAmountCents: null,
        grandTotalCents: 30000,
        orders: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            createdAt: new Date().toISOString(),
            totalCents: 30000,
            note: 'Paid by QR',
            items: [
              {
                name: 'Cappuccino',
                quantity: 1,
                lineTotalCents: 30000
              }
            ]
          }
        ]
      }
    }
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()

  await page.goto(body.receiptUrl)
  await expect(page.getByRole('heading', { name: 'OrderDesk' })).toBeVisible()
  await expect(page.getByText('Receipt Guest')).toBeVisible()
  await expect(page.getByText('Cappuccino')).toBeVisible()
  await expect(page.getByText('Grand total')).toBeVisible()
  await expect(page.getByText('₹300.00').first()).toBeVisible()

  await page.goto('/print/receipt?token=not-a-real-token')
  await expect(page.getByText('Grand total')).toBeHidden()
})
