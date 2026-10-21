import { expect, test } from 'vitest'
import { adminHeaders, buildTestApp, getTestCafeId, loginAdmin } from './helpers.js'
import { withIntegrationPool } from './tenant-fixtures.js'

test('admin order saves guest details for a new table session and preserves them on later orders', async () => {
  const app = await buildTestApp()
  const cafeId = await getTestCafeId()
  const tableId = 'admin-guest-details-test'
  try {
    await withIntegrationPool((pool) => pool.query('insert into public.tables(cafe_id,id,label) values($1,$2,$3)', [cafeId, tableId, 'Guest details test']))
    const accessToken = await loginAdmin(app)
    for (const customerName of ['Named Guest', 'Do not replace']) {
      const response = await app.inject({
        method: 'POST', url: '/admin/orders', headers: { ...adminHeaders(accessToken), 'x-cafepos-cafe-id': cafeId },
        payload: { orderType: 'table', tableId, customerName, customerPhone: '9000000055', items: [{ itemId: 'c1', quantity: 1 }], customItems: [], note: '' }
      })
      expect(response.statusCode).toBe(200)
    }
    await withIntegrationPool(async (pool) => {
      const result = await pool.query('select guest_name,guest_phone from public.table_sessions where cafe_id=$1 and table_id=$2', [cafeId, tableId])
      expect(result.rows).toEqual([{ guest_name: 'Named Guest', guest_phone: '9000000055' }])
    })
  } finally {
    await app.close()
    await withIntegrationPool(async (pool) => {
      await pool.query('delete from public.order_items where cafe_id=$1 and order_id in (select id from public.orders where cafe_id=$1 and table_id=$2)', [cafeId, tableId])
      await pool.query('delete from public.orders where cafe_id=$1 and table_id=$2', [cafeId, tableId])
      await pool.query('delete from public.table_sessions where cafe_id=$1 and table_id=$2', [cafeId, tableId])
      await pool.query('delete from public.table_qr_mappings where cafe_id=$1 and table_id=$2', [cafeId, tableId])
      await pool.query('delete from public.tables where cafe_id=$1 and id=$2', [cafeId, tableId])
    })
  }
})
