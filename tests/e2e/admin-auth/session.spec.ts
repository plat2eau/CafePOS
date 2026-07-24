import { expect, test } from '@playwright/test'

import { adminUser, cleanMutableData, loginAdminInBrowser } from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin login rejects invalid credentials and protected pages redirect to login', async ({ page }) => {
  await page.goto('/admin/sessions')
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
  const firstContext = await browser.newContext()
  const secondContext = await browser.newContext()
  const firstPage = await firstContext.newPage()
  const secondPage = await secondContext.newPage()

  try {
    await loginAdminInBrowser(firstPage)
    await loginAdminInBrowser(secondPage)

    await firstPage.getByRole('button', { name: /Open profile menu for/ }).click()
    await firstPage.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(firstPage).toHaveURL(/\/admin\/login/)

    await firstPage.goto('/admin/sessions')
    await expect(firstPage).toHaveURL(/\/admin\/login\?error=unauthorized/)

    await secondPage.goto('/admin/sessions')
    await expect(secondPage.getByRole('heading', { name: 'Active sessions' })).toBeVisible()
  } finally {
    await firstContext.close()
    await secondContext.close()
  }
})
