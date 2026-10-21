import pg from 'pg'
import { expect, test } from '@playwright/test'
import { testCafeSlug } from './helpers'

test('anonymous public menu supports browsing without ordering or session cookies', async ({page,context,request}) => {
  const mutations: string[] = []
  page.on('request',request => { if (request.method() === 'POST') mutations.push(request.url()) })
  const response = await request.get('http://127.0.0.1:4100/c/' + testCafeSlug + '/menu')
  expect(response.status(), await response.text()).toBe(200)
  await page.setViewportSize({width:390,height:844})
  await page.goto(`/c/${testCafeSlug}/menu`)
  await expect(page.getByRole('heading',{name:'Espresso',exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:/Add|Place order|Continue to menu/})).toHaveCount(0)
  await page.getByPlaceholder('Search items or categories').fill('Espresso')
  await expect(page.getByRole('heading',{name:'Espresso',exact:true})).toBeVisible()
  await page.getByRole('button', {name:'Non veg',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Espresso',exact:true})).toHaveCount(0)
  await page.getByRole('button', {name:'All',exact:true}).click()
  await page.getByPlaceholder('Search items or categories').fill('no-such-menu-item')
  await expect(page.getByRole('heading',{name:'No matching items'})).toBeVisible()
  await page.getByPlaceholder('Search items or categories').fill('')
  const pool = new pg.Pool({connectionString:process.env.DATABASE_URL,ssl:false})
  try {
    await pool.query("update public.menu_items set is_available=false where name='Espresso' and cafe_id=(select id from public.cafes where slug=$1)",[testCafeSlug])
    await page.reload()
    await expect(page.getByRole('heading',{name:'Espresso',exact:true})).toHaveCount(0)
  } finally {
    await pool.query("update public.menu_items set is_available=true where name='Espresso' and cafe_id=(select id from public.cafes where slug=$1)",[testCafeSlug])
    await pool.end()
  }
  expect(await context.cookies()).toEqual([])
  expect(mutations).toEqual([])
})
