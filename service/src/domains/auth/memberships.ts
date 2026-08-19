import type {
  AdminAuthContext,
  CafeMembershipSummary,
  SelectedCafeSummary
} from '@cafepos/backend-contract'
import type pg from 'pg'

import { currentCafeSubscriptionJoinSql } from '../subscriptions/current-subscription.js'

type CafeMembershipRow = {
  membership_id: string
  cafe_id: string
  cafe_slug: string
  cafe_name: string
  cafe_logo_url: string | null
  cafe_logo_light_url: string | null
  cafe_logo_dark_url: string | null
  cafe_light_color_scheme: CafeMembershipSummary['cafe']['lightColorScheme']
  cafe_dark_color_scheme: CafeMembershipSummary['cafe']['darkColorScheme']
  plan_code: string | null
  plan_is_active: boolean | null
  plan_name: string | null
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
      status: row.cafe_status,
      logoUrl: row.cafe_logo_url,
      logoLightUrl: row.cafe_logo_light_url,
      logoDarkUrl: row.cafe_logo_dark_url,
      lightColorScheme: row.cafe_light_color_scheme,
      darkColorScheme: row.cafe_dark_color_scheme,
      planCode: row.plan_code,
      planIsActive: row.plan_is_active,
      planName: row.plan_name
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
        cafe_settings.logo_url as cafe_logo_url,
        cafe_settings.logo_light_url as cafe_logo_light_url,
        cafe_settings.logo_dark_url as cafe_logo_dark_url,
        coalesce(cafe_settings.light_color_scheme, 'cafepos-house') as cafe_light_color_scheme,
        coalesce(cafe_settings.dark_color_scheme, 'cafepos-house') as cafe_dark_color_scheme,
        subscriptions.plan_code,
        plans.is_active as plan_is_active,
        plans.name as plan_name,
        memberships.role,
        memberships.status
      from public.cafe_memberships as memberships
      join public.cafes as cafes on cafes.id = memberships.cafe_id
      left join public.cafe_settings on cafe_settings.cafe_id = cafes.id
      ${currentCafeSubscriptionJoinSql}
      left join public.plans on plans.code = subscriptions.plan_code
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
