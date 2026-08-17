import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  getActiveSessionPin,
  guestTablePath
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('guest joins an occupied table only with the active session PIN', async ({ page, request }) => {
  await createTableOrder(request, {
    tableId: '1',
    name: 'Original Guest',
    phone: '9000000001'
  })
  const sessionPin = await getActiveSessionPin('1')
  const wrongPin = sessionPin === '0000' ? '9999' : '0000'

  await page.goto(guestTablePath('1'))
  await expect(page.getByText('This table is already in session.')).toBeVisible()

  await page.getByLabel('Guest name').fill('Joining Guest')
  await page.getByLabel('Phone number').fill('9000000002')
  await page.getByLabel('Session PIN').fill(wrongPin)
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await expect(page.getByText('That PIN is incorrect for this table.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Espresso' })).toBeHidden()

  await page.getByLabel('Guest name').fill('Joining Guest')
  await page.getByLabel('Phone number').fill('9000000002')
  await page.getByLabel('Session PIN').fill(sessionPin)
  await page.getByRole('button', { name: 'Continue to menu' }).click()

  await expect(page.getByRole('heading', { name: 'Espresso' })).toBeVisible()
})
