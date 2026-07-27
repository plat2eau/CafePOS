import type {
  AdminAuthContext,
  CafeMembershipSummary,
  SelectedCafeSummary
} from '@cafepos/backend-contract'
import type pg from 'pg'

type CafeMembershipRow = {
  membership_id: string
  cafe_id: string
  cafe_slug: string
  cafe_name: string
  cafe_status: CafeMembershipSummary['cafe']['status']
  role: CafeMembershipSummary['role']
  status: CafeMembershipSummary['status']
}

export type ActiveCafeMemberships = {
  activeCafe: SelectedCafeSummary | null
  memberships: CafeMembershipSummary[]
}

function toMembershipSummary(row: CafeMembershipRow): CafeMembershipSummary {
  return {
    membershipId: row.membership_id,
    cafe: {
      id: row.cafe_id,
      slug: row.cafe_slug,
      name: row.cafe_name,
      status: row.cafe_status
    },
    role: row.role,
    status: row.status
  }
}

function toSelectedCafeSummary(
  membership: CafeMembershipSummary
): SelectedCafeSummary {
  return {
    ...membership.cafe,
    membershipId: membership.membershipId,
    role: membership.role,
    membershipStatus: membership.status
  }
}

export async function loadActiveCafeMemberships(
  client: pg.Pool | pg.PoolClient,
  userId: string
): Promise<ActiveCafeMemberships> {
  const result = await client.query<CafeMembershipRow>(
    `
      select
        memberships.id as membership_id,
        cafes.id as cafe_id,
        cafes.slug as cafe_slug,
        cafes.name as cafe_name,
        cafes.status as cafe_status,
        memberships.role,
        memberships.status
      from public.cafe_memberships as memberships
      join public.cafes as cafes on cafes.id = memberships.cafe_id
      where memberships.user_id = $1
        and memberships.status = 'active'
      order by cafes.name asc, cafes.slug asc
    `,
    [userId]
  )
  const memberships = result.rows.map(toMembershipSummary)

  return {
    memberships,
    activeCafe: memberships.length === 1 ? toSelectedCafeSummary(memberships[0]) : null
  }
}

export async function withActiveCafeMemberships(
  client: pg.Pool | pg.PoolClient,
  auth: AdminAuthContext
): Promise<AdminAuthContext> {
  return {
    ...auth,
    ...(await loadActiveCafeMemberships(client, auth.userId))
  }
}
