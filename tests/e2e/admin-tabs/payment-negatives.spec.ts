import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createChargedTabDirect,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('tab payment dialog rejects invalid amount and overpayment without changing due', async ({
  page
}) => {
  const tabResult = await createChargedTabDirect({
    name: 'Payment Negative Guest',
    phone: '9777777777',
    amountCents: 15000,
    orderCount: 1
  })

  await loginAdminInBrowser(page)
  await page.goto(`/admin/tabs/${tabResult.tab.id}`)
  await expect(page.getByRole('heading', { name: 'Payment Negative Guest' })).toBeVisible()
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Clear tab' }).click()
  const paymentDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Record tab payment' })
  })
  await expect(paymentDialog).toBeVisible()

  await paymentDialog.getByLabel('Payment amount').fill('')
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(page.getByText('Enter a valid payment amount.')).toBeVisible()

  await paymentDialog.getByLabel('Payment amount').fill('200')
  await paymentDialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(paymentDialog).toBeVisible()
  await expect(paymentDialog.getByText('₹150.00')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('₹150.00').filter({ visible: true }).first()).toBeVisible()
})
