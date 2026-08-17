import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  getActiveSessionPin,
  guestTablePath,
  guestTableSessionStorageKey
} from '../helpers'

const appBaseUrl = process.env.E2E_APP_BASE_URL ?? 'http://127.0.0.1:3100'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('guest session auto-restores after cookie loss and still allows another device to join by PIN', async ({
  browser,
  page
}) => {
  await page.goto(guestTablePath('2'))
  await page.getByLabel('Guest name').fill('Restore Guest')
  await page.getByLabel('Phone number').fill('9000000002')
  await page.getByRole('button', { name: 'Continue to menu' }).click()
  await expect(page.getByRole('heading', { name: 'Espresso' })).toBeVisible()

  const storedSessionId = await page.evaluate(
    (storageKey) => window.localStorage.getItem(storageKey),
    guestTableSessionStorageKey('2')
  )
  expect(storedSessionId).toBeTruthy()

  await page.context().clearCookies()
  await page.goto(guestTablePath('2'))
  await expect(page.getByRole('heading', { name: 'Espresso' })).toBeVisible()
  await expect(page.getByText('This table is already in session.')).toBeHidden()

  const sessionPin = await getActiveSessionPin('2')
  const secondContext = await browser.newContext({ baseURL: appBaseUrl })
  const secondDevice = await secondContext.newPage()

  try {
    await secondDevice.goto(guestTablePath('2'))
    await expect(secondDevice.getByText('This table is already in session.')).toBeVisible()
    await secondDevice.getByLabel('Guest name').fill('Second Restore Device')
    await secondDevice.getByLabel('Phone number').fill('9000000012')
    await secondDevice.getByLabel('Session PIN').fill(sessionPin)
    await secondDevice.getByRole('button', { name: 'Continue to menu' }).click()
    await expect(secondDevice.getByRole('heading', { name: 'Espresso' })).toBeVisible()
  } finally {
    await secondContext.close()
  }
})
