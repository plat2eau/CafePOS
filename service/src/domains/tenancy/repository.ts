import type { AdminRole } from '@cafepos/backend-contract'
import type pg from 'pg'

export const defaultCafeId = '11111111-1111-4111-8111-111111111111'

export type CafeMembershipRole = 'owner' | 'admin' | 'staff'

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
