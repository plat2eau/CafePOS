import { expect, test } from '@playwright/test'
import pg from 'pg'
import { cleanMutableData, getTestCafeId, guestTablePath, loginAdminInBrowser } from '../helpers'

test('admin assigns a QR alias and guests retain their session through the legacy link', async ({ page, browser }) => {
  await cleanMutableData()
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test', ssl: false })
  const cafeId = await getTestCafeId()
  const guest = await browser.newContext()
  try {
    await loginAdminInBrowser(page)
    await page.goto('/admin/menu/tables')
    await page.getByRole('button', { name: 'Edit Table 1', exact: true }).click()
    await page.getByLabel('QR code', { exact: true }).fill('entrance-qr')
    await page.getByRole('button', { name: 'Save table', exact: true }).click()
    await expect(page.getByText('/c/cafepos-test-cafe/table/entrance-qr', { exact: true })).toBeVisible()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download QR for Table 1', exact: true }).click()
    expect((await download).suggestedFilename()).toBe('table-1-qr.png')

    const guestPage = await guest.newPage()
    await guestPage.goto(guestTablePath('entrance-qr'))
    await guestPage.getByLabel('Guest name').fill('QR Guest')
    await guestPage.getByLabel('Phone number').fill('9000000055')
    await guestPage.getByRole('button', { name: 'Continue to menu' }).click()
    await expect(guestPage.getByRole('heading', { name: 'Espresso', exact: true })).toBeVisible()
    const cookies = await guest.cookies()
    await guestPage.goto(guestTablePath('1'))
    await expect(guestPage.getByRole('heading', { name: 'Espresso', exact: true })).toBeVisible()
    expect(await guest.cookies()).toEqual(cookies)
    const count = await pool.query('select count(*)::int as count from public.table_sessions where cafe_id=$1 and table_id=$2', [cafeId, '1'])
    expect(count.rows[0].count).toBe(1)
  } finally {
    await guest.close()
    await pool.query('update public.tables set qr_code=null where cafe_id=$1 and id=$2', [cafeId, '1'])
    await pool.end()
  }
})
