import type pg from 'pg'
import { publicMenuResponseSchema } from '@cafepos/backend-contract'
import { findCafeTenantBySlug } from '../tenancy/repository.js'
import { getMenuCategories, getMenuItems } from './repository.js'

export async function getPublicMenu(pool: pg.Pool, slug: string) {
  const cafe = await findCafeTenantBySlug(pool, slug)
  if (!cafe) return null
  const [categories, items, settings] = await Promise.all([
    getMenuCategories(pool, { cafeId: cafe.id }), getMenuItems(pool, { cafeId: cafe.id }),
    pool.query('select display_name,logo_url,logo_light_url,logo_dark_url,light_color_scheme,dark_color_scheme from public.cafe_settings where cafe_id=$1', [cafe.id])
  ])
  const activeCategories = new Set(categories.map(category => category.id))
  const branding = settings.rows[0]
  // Explicit schema strips operational fields; the public loader never reads sessions/orders.
  return publicMenuResponseSchema.parse({
    ok: true,
    cafe: { name: branding?.display_name?.trim() || cafe.name, logoUrl: branding?.logo_url ?? null,
      logoLightUrl: branding?.logo_light_url ?? null, logoDarkUrl: branding?.logo_dark_url ?? null,
      lightColorScheme: branding?.light_color_scheme ?? null, darkColorScheme: branding?.dark_color_scheme ?? null },
    categories, items: items.filter(item => activeCategories.has(item.category_id))
  })
}
