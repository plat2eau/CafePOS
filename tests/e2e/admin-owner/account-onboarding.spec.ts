import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('owner account shows onboarding checklist and updates first test order progress', async ({
  page,
  request
}) => {
  await loginAdminInBrowser(page)
  await page.goto('/admin/owner/account')

  const main = page.getByRole('main')

  await expect(page.getByRole('heading', { name: 'Account and plan' })).toBeVisible()
  await expect(main.getByRole('heading', { name: 'Subscription details' })).toBeVisible()
  await expect(main.getByText('Plan code')).toBeVisible()
  await expect(main.getByText('Current plan started')).toBeVisible()
  await expect(main.getByText('Expiry / renewal')).toBeVisible()
  await expect(main.getByText('No expiry date set')).toBeVisible()
  await expect(main.getByText('Current period')).toBeVisible()
  await expect(main.getByText('Cafe status')).toBeVisible()
  await expect(main.getByText('Cafe ID')).toBeVisible()
  await expect(main.getByRole('heading', { name: 'Feature access' })).toBeVisible()
  await expect(main.getByText('Basic reports')).toBeVisible()
  await expect(main.getByText('CSV exports')).toBeVisible()
  await expect(main.getByText('Purchase tracking')).toBeVisible()
  await expect(main.getByText('Tabs')).toBeVisible()
  await expect(main.getByText('Advanced analytics')).toHaveCount(0)
  await expect(main.getByText('Multi-outlet')).toHaveCount(0)
  await expect(main.getByText('Native printer bridge')).toHaveCount(0)

  const checklist = page.getByRole('list', { name: 'Onboarding checklist' })

  await expect(checklist).toBeVisible()
  await expect(page.getByText('5/9')).toBeVisible()
  await expect(checklist.getByRole('listitem', { name: 'Tables: complete' })).toBeVisible()
  await expect(
    checklist.getByRole('listitem', { name: 'Menu categories: complete' })
  ).toBeVisible()
  await expect(checklist.getByRole('listitem', { name: 'Menu items: complete' })).toBeVisible()
  await expect(
    checklist.getByRole('listitem', { name: 'First test order: pending' })
  ).toBeVisible()

  await createTableOrder(request, {
    tableId: '1',
    name: 'Onboarding Guest',
    phone: '9000000099'
  })
  await page.reload()

  await expect(page.getByText('6/9')).toBeVisible()
  await expect(
    page
      .getByRole('list', { name: 'Onboarding checklist' })
      .getByRole('listitem', { name: 'First test order: complete' })
  ).toBeVisible()
})
