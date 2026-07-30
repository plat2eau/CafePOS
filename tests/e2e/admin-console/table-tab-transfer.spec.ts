import { expect, test } from '@playwright/test'

import {
  cleanMutableData,
  createTabDirect,
  createTableOrder,
  loginAdminInBrowser
} from '../helpers'

test.beforeEach(async () => {
  await cleanMutableData()
})

test('admin transfers a table session to a tab through the settlement dialog', async ({
  page,
  request
}) => {
  await createTableOrder(request, {
    tableId: '6',
    name: 'UI Transfer Guest',
    phone: '9000000006'
  })
  const tabResult = await createTabDirect({
    name: 'UI Transfer Guest',
    phone: '9000000006'
  })

  await loginAdminInBrowser(page)
  await page.goto('/admin/tables')
  await expect(page.getByRole('heading', { name: 'Sessions' })).toBeVisible()
  await expect(page.getByText(/UI Transfer Guest/)).toBeVisible()

  await page.getByRole('button', { name: 'Open actions for Table 6' }).click()
  await page.getByRole('menuitem', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: 'Settle Table 6' })).toBeVisible()
  await page.getByRole('button', { name: 'Transfer to tab' }).click()

  const transferDialog = page.getByRole('dialog').filter({
    has: page.getByRole('heading', { name: 'Move Table 6 to a tab' })
  })
  await expect(transferDialog).toBeVisible()
  await transferDialog.getByLabel('Find tab').fill('UI Transfer Guest')
  await transferDialog.getByRole('radio', { name: /UI Transfer Guest/ }).click()
  await transferDialog.getByRole('button', { name: 'Transfer to tab' }).click()

  await expect(page.getByText('Table session transferred to tab.')).toBeVisible()
  await expect(page.getByText(/UI Transfer Guest/)).toBeHidden()

  await page.goto(`/admin/tabs/${tabResult.tab.id}`)
  await expect(page.getByRole('heading', { name: 'UI Transfer Guest' })).toBeVisible()
  await expect(page.getByText('Table session')).toBeVisible()
})
