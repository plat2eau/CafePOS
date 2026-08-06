import type pg from 'pg'

export type SupportCafeStatus = 'trialing' | 'active' | 'past_due' | 'disabled'

export type SupportCafeListFilters = {
  search?: string
  status?: SupportCafeStatus
}

export type UpdateSupportCafeSubscriptionInput = {
  notes?: string | null
  planCode?: string
  status: SupportCafeStatus
}

type SupportCafeRow = {
  admin_count: number
  cafe_status: string
  created_at: string
  disabled_at: string | null
  id: string
  last_activity_at: string | null
  name: string
  owner_count: number
  past_due_since: string | null
  plan_code: string | null
  plan_name: string | null
  slug: string
  staff_count: number
  subscription_status: string | null
  updated_at: string
}

type SupportUserRow = {
  display_name: string | null
  email: string
  id: string
  is_active: boolean
  membership_status: string
  role: string
}

function cafeSummaryQuery(whereClause: string) {
  return `
    select
      cafes.id,
      cafes.slug,
      cafes.name,
      cafes.status as cafe_status,
      cafes.created_at,
      cafes.updated_at,
      subscriptions.plan_code,
      subscriptions.status as subscription_status,
      subscriptions.past_due_since,
      subscriptions.disabled_at,
      plans.name as plan_name,
      coalesce(members.owner_count, 0)::int as owner_count,
      coalesce(members.admin_count, 0)::int as admin_count,
      coalesce(members.staff_count, 0)::int as staff_count,
      activity.last_activity_at
    from public.cafes
    left join public.cafe_subscriptions as subscriptions
      on subscriptions.cafe_id = cafes.id
    left join public.plans
      on plans.code = subscriptions.plan_code
    left join lateral (
      select
        count(*) filter (where role = 'owner' and status = 'active')::int as owner_count,
        count(*) filter (where role = 'admin' and status = 'active')::int as admin_count,
        count(*) filter (where role = 'staff' and status = 'active')::int as staff_count
      from public.cafe_memberships
      where cafe_memberships.cafe_id = cafes.id
    ) as members on true
    left join lateral (
      select max(created_at) as last_activity_at
      from public.orders
      where orders.cafe_id = cafes.id
    ) as activity on true
    ${whereClause}
  `
}

function mapCafe(row: SupportCafeRow) {
  return {
    adminCount: row.admin_count,
    cafeStatus: row.cafe_status,
    createdAt: row.created_at,
    disabledAt: row.disabled_at,
    id: row.id,
    lastActivityAt: row.last_activity_at,
    name: row.name,
    ownerCount: row.owner_count,
    pastDueSince: row.past_due_since,
    planCode: row.plan_code,
    planName: row.plan_name,
    slug: row.slug,
    staffCount: row.staff_count,
    subscriptionStatus: row.subscription_status,
    updatedAt: row.updated_at
  }
}

export async function listSupportCafes(pool: pg.Pool, filters: SupportCafeListFilters) {
  const clauses: string[] = []
  const values: unknown[] = []

  if (filters.status) {
    values.push(filters.status)
    clauses.push(`coalesce(subscriptions.status, cafes.status) = $${values.length}`)
  }

  if (filters.search) {
    values.push(`%${filters.search.toLowerCase()}%`)
    clauses.push(`(lower(cafes.name) like $${values.length} or lower(cafes.slug) like $${values.length})`)
  }

  const whereClause = clauses.length > 0 ? `where ${clauses.join(' and ')}` : ''
  const result = await pool.query<SupportCafeRow>(
    `${cafeSummaryQuery(whereClause)} order by cafes.created_at desc, cafes.slug asc limit 100`,
    values
  )

  return {
    cafes: result.rows.map(mapCafe)
  }
}

export async function getSupportCafe(pool: pg.Pool, cafeId: string) {
  const cafe = await pool.query<SupportCafeRow>(
    `${cafeSummaryQuery('where cafes.id = $1')} limit 1`,
    [cafeId]
  )
  const row = cafe.rows[0]

  if (!row) {
    return null
  }

  const users = await pool.query<SupportUserRow>(
    `
      select
        admin_users.id,
        admin_users.email,
        admin_users.display_name,
        admin_users.is_active,
        cafe_memberships.role,
        cafe_memberships.status as membership_status
      from public.cafe_memberships
      join public.admin_users on admin_users.id = cafe_memberships.user_id
      where cafe_memberships.cafe_id = $1
      order by cafe_memberships.role asc, admin_users.email asc
    `,
    [cafeId]
  )

  return {
    cafe: mapCafe(row),
    users: users.rows.map((user) => ({
      displayName: user.display_name,
      email: user.email,
      id: user.id,
      isActive: user.is_active,
      membershipStatus: user.membership_status,
      role: user.role
    }))
  }
}

export async function updateSupportCafeSubscription(
  pool: pg.Pool,
  cafeId: string,
  input: UpdateSupportCafeSubscriptionInput
) {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const cafe = await client.query<{ id: string }>(
      'update public.cafes set status = $2, updated_at = now() where id = $1 returning id',
      [cafeId, input.status]
    )

    if (!cafe.rows[0]) {
      await client.query('rollback')
      return null
    }

    await client.query(
      `
        insert into public.cafe_subscriptions (
          cafe_id,
          plan_code,
          status,
          past_due_since,
          disabled_at,
          notes
        )
        values (
          $1,
          coalesce($2, 'pilot_starter'),
          $3,
          case when $3 = 'past_due' then now() else null end,
          case when $3 = 'disabled' then now() else null end,
          $4
        )
        on conflict (cafe_id) do update
        set plan_code = coalesce($2, public.cafe_subscriptions.plan_code),
            status = excluded.status,
            past_due_since = excluded.past_due_since,
            disabled_at = excluded.disabled_at,
            notes = $4,
            updated_at = now()
      `,
      [cafeId, input.planCode ?? null, input.status, input.notes ?? null]
    )
    await client.query('commit')

    return getSupportCafe(pool, cafeId)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
