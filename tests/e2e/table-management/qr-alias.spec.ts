import { expect, test } from '@playwright/test'
import pg from 'pg'
import { randomUUID } from 'node:crypto'
import { cleanMutableData, getTestCafeId, guestTablePath, loginAdminInBrowser } from '../helpers'

test('admin downloads a global QR and guests retain their session through the legacy link', async ({ page, browser }) => {
  await cleanMutableData()
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? 'postgres://postgres:12345@localhost:5432/cafepos_test', ssl: false })
  const cafeId = await getTestCafeId()
  const guest = await browser.newContext()
  const extraTokens = [randomUUID(), randomUUID()]
  try {
    await loginAdminInBrowser(page)
    await page.goto('/admin/menu/tables')
    await page.getByRole('button', { name: 'Actions for Table 1', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Edit', exact: true }).click()
    await expect(page.getByLabel('QR code', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Save table', exact: true }).click()
    await page.getByRole('button', { name: 'Actions for Table 1', exact: true }).click()
    await page.getByRole('menuitem', { name: 'QR mappings', exact: true }).click()
    await expect(page.getByText('Primary', {exact:true})).toHaveCount(0)
    for (const token of extraTokens) {
      await page.getByLabel('QR hash or link', { exact: true }).fill(`https://example.com/q/${token}`)
      await page.getByRole('button', { name: 'Attach QR', exact: true }).click()
      await expect(page.getByRole('link', { name: `/q/${token}`, exact: true })).toBeVisible()
    }
    const download = page.waitForEvent('download')
    await page.getByRole('button', {name:`Download QR ${extraTokens[0]}`,exact:true}).click()
    expect((await download).suggestedFilename()).toBe(`qr-${extraTokens[0]}.png`)
    const guestPage = await guest.newPage()
    await guestPage.goto(`/q/${extraTokens[0]}`)
    await guestPage.getByLabel('Guest name').fill('QR Guest')
    await guestPage.getByLabel('Phone number').fill('9000000055')
    await guestPage.getByRole('button', { name: 'Continue to menu' }).click()
    await expect(guestPage.getByRole('heading', { name: 'Espresso', exact: true })).toBeVisible()
    const cookies = await guest.cookies()
    for (const token of extraTokens) {
      await guestPage.goto(`/q/${token}`)
      await expect(guestPage.getByRole('heading', { name: 'Espresso', exact: true })).toBeVisible()
      expect(await guest.cookies()).toEqual(cookies)
    }
    await guestPage.goto(guestTablePath('1'))
    await expect(guestPage.getByRole('heading', { name: 'Espresso', exact: true })).toBeVisible()
    expect(await guest.cookies()).toEqual(cookies)
    await page.getByRole('button',{name:`Delete QR mapping ${extraTokens[0]}`,exact:true}).click()
    await page.getByRole('button',{name:'Cancel',exact:true}).click()
    await expect(page.getByRole('link',{name:`/q/${extraTokens[0]}`,exact:true})).toBeVisible()
    await page.getByRole('button',{name:`Delete QR mapping ${extraTokens[0]}`,exact:true}).click()
    await page.getByRole('button',{name:'Delete mapping',exact:true}).click()
    await expect(page.getByRole('link',{name:`/q/${extraTokens[0]}`,exact:true})).toHaveCount(0)
    await expect(page.getByRole('link',{name:`/q/${extraTokens[1]}`,exact:true})).toBeVisible()
    await guestPage.goto(`/q/${extraTokens[1]}`)
    await expect(guestPage.getByRole('heading',{name:'Espresso',exact:true})).toBeVisible()
    const count = await pool.query('select count(*)::int as count from public.table_sessions where cafe_id=$1 and table_id=$2', [cafeId, '1'])
    expect(count.rows[0].count).toBe(1)
  } finally {
    await guest.close()
    await pool.query('delete from public.table_qr_mappings where token=any($1::uuid[])', [extraTokens])
    await pool.query('update public.tables set qr_code=null where cafe_id=$1 and id=$2', [cafeId, '1'])
    await pool.end()
  }
})
