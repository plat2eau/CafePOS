import type { AdminRole } from '@cafepos/backend-contract'
import type pg from 'pg'

export const defaultCafeId = '11111111-1111-4111-8111-111111111111'

export type CafeMembershipRole = 'owner' | 'admin' | 'staff'

export type CafeTenant = {
  id: string
  name: string
  slug: string
  status: string
}

export function membershipRoleFromLegacyAdminRole(role: AdminRole): CafeMembershipRole {
  return role === 'admin' ? 'admin' : 'staff'
}

export async function ensureDefaultCafeMembershipForAdmin(
  pool: pg.Pool,
  input: {
    legacyRole: AdminRole
    userId: string
  }
): Promise<void> {
  await pool.query(
    `
      insert into public.cafe_memberships (cafe_id, user_id, role, status)
      values ($1, $2, $3, 'active')
      on conflict (cafe_id, user_id) do update
      set role = excluded.role,
          status = 'active',
          updated_at = now()
    `,
    [defaultCafeId, input.userId, membershipRoleFromLegacyAdminRole(input.legacyRole)]
  )
}

export async function findCafeTenantBySlug(
  pool: pg.Pool,
  slug: string
): Promise<CafeTenant | null> {
  const result = await pool.query<CafeTenant>(
    `
      select id, slug, name, status
      from public.cafes
      where slug = $1
        and status in ('setup', 'trialing', 'active', 'past_due')
      limit 1
    `,
    [slug]
  )

  return result.rows[0] ?? null
}
