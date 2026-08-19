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

  await expect(page.getByRole('heading', { name: 'Account and plan' })).toBeVisible()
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
