import { expect, test, type BrowserContext } from '@playwright/test'

import { adminUser, cleanMutableData, loginAdminInBrowser } from '../helpers'

async function closeContextWithoutBlockingTest(context: BrowserContext) {
  await Promise.race([
    context.close().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2_000))
  ])
}

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin login rejects invalid credentials and protected pages redirect to login', async ({ page }) => {
  await page.goto('/admin/orders')
  await expect(page).toHaveURL(/\/admin\/login\?error=unauthorized/)
  await expect(
    page.getByText('Please sign in with a staff account to open the admin area.')
  ).toBeVisible()

  await page.getByLabel('Email').fill(adminUser.email)
  await page.getByLabel('Password').fill('WrongPassword123!')
  await page.getByRole('button', { name: 'Sign in to admin' }).click()

  await expect(page.getByText('Invalid email or password.')).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/login/)
})

test('admin logout revokes only the current browser session', async ({ browser }) => {
  test.setTimeout(60_000)

  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  const secondPage = await secondContext.newPage()

  try {
    await loginAdminInBrowser(firstPage)
    await loginAdminInBrowser(secondPage)

    await firstPage.getByRole('button', { name: /Open workspace menu for/ }).click()
    await firstPage.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(firstPage).toHaveURL(/\/admin\/login/)

    await firstPage.goto('/admin/orders')
    await expect(firstPage).toHaveURL(/\/admin\/login\?error=unauthorized/)

    await secondPage.goto('/admin/orders')
    await expect(secondPage.getByRole('heading', { name: 'Orders', exact: true })).toBeVisible()
  } finally {
    await closeContextWithoutBlockingTest(firstContext)
    await closeContextWithoutBlockingTest(secondContext)
  }
})
