import type pg from 'pg'
import type {
  AdminStaffMember,
  StaffCreateRequest,
  StaffInviteRequest,
  StaffRoleRequest,
  StaffStatusRequest
} from '@cafepos/backend-contract'

import type { CafeRequestContext } from '../../infra/http/admin-auth.js'
import { hashPassword } from '../auth/passwords.js'

type StaffMemberRow = {
  membership_id: string
  user_id: string
  email: string
  display_name: string | null
  role: AdminStaffMember['role']
  status: AdminStaffMember['status']
  created_at: Date | string
  updated_at: Date | string
}

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value
}

function toStaffMember(row: StaffMemberRow): AdminStaffMember {
  return {
    membershipId: row.membership_id,
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  }
}

async function isFinalActiveOwner(
  pool: pg.Pool,
  cafeId: string,
  membershipId: string
): Promise<boolean> {
  const result = await pool.query<{
    active_owner_count: string
    target_is_active_owner: boolean
  }>(
    `
      select
        count(*) filter (where role = 'owner' and status = 'active') as active_owner_count,
        coalesce(bool_or(id = $2 and role = 'owner' and status = 'active'), false) as target_is_active_owner
      from public.cafe_memberships
      where cafe_id = $1
    `,
    [cafeId, membershipId]
  )
  const row = result.rows[0]

  return Boolean(row?.target_is_active_owner) && Number(row?.active_owner_count ?? 0) <= 1
}

export async function getAdminStaffMembers(pool: pg.Pool, context: CafeRequestContext) {
  const result = await pool.query<StaffMemberRow>(
    `
      select
        memberships.id as membership_id,
        users.id as user_id,
        users.email,
        users.display_name,
        memberships.role,
        memberships.status,
        memberships.created_at,
        memberships.updated_at
      from public.cafe_memberships as memberships
      join public.admin_users as users on users.id = memberships.user_id
      where memberships.cafe_id = $1
      order by
        case memberships.status when 'active' then 0 when 'invited' then 1 else 2 end,
        case memberships.role when 'owner' then 0 when 'admin' then 1 else 2 end,
        users.email asc
    `,
    [context.cafeId]
  )

  return { ok: true, staff: result.rows.map(toStaffMember) }
}

export async function inviteStaffMember(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: StaffInviteRequest
) {
  const result = await pool.query<StaffMemberRow>(
    `
      with target_user as (
        select id
        from public.admin_users
        where email = $2
          and is_active = true
      ),
      upserted as (
        insert into public.cafe_memberships (cafe_id, user_id, role, status)
        select $1, target_user.id, $3, 'active'
        from target_user
        on conflict (cafe_id, user_id) do update
        set role = excluded.role,
            status = 'active',
            updated_at = now()
        returning id, user_id, role, status, created_at, updated_at
      )
      select
        upserted.id as membership_id,
        users.id as user_id,
        users.email,
        users.display_name,
        upserted.role,
        upserted.status,
        upserted.created_at,
        upserted.updated_at
      from upserted
      join public.admin_users as users on users.id = upserted.user_id
    `,
    [context.cafeId, input.email, input.role]
  )

  return result.rows[0] ? { ok: true, staffMember: toStaffMember(result.rows[0]) } : null
}

export async function createStaffMember(
  pool: pg.Pool,
  context: CafeRequestContext,
  input: StaffCreateRequest
) {
  const client = await pool.connect()
  const email = input.email.trim().toLowerCase()
  const { hash, salt } = await hashPassword(input.password)

  try {
    await client.query('begin')
    const userResult = await client.query<{ id: string }>(
      `
        insert into public.admin_users (email, password_hash, password_salt, display_name)
        values ($1, $2, $3, $4)
        on conflict (email) do nothing
        returning id
      `,
      [email, hash, salt, input.displayName]
    )
    const userId = userResult.rows[0]?.id

    if (!userId) {
      await client.query('rollback')
      return 'user_exists'
    }

    const staffResult = await client.query<StaffMemberRow>(
      `
        with upserted as (
          insert into public.cafe_memberships (cafe_id, user_id, role, status)
          values ($1, $2, $3, 'active')
          on conflict (cafe_id, user_id) do update
          set role = excluded.role,
              status = 'active',
              updated_at = now()
          returning id, user_id, role, status, created_at, updated_at
        )
        select
          upserted.id as membership_id,
          users.id as user_id,
          users.email,
          users.display_name,
          upserted.role,
          upserted.status,
          upserted.created_at,
          upserted.updated_at
        from upserted
        join public.admin_users as users on users.id = upserted.user_id
      `,
      [context.cafeId, userId, input.role]
    )

    await client.query('commit')
    return { ok: true, staffMember: toStaffMember(staffResult.rows[0]) }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function updateStaffMemberRole(
  pool: pg.Pool,
  context: CafeRequestContext,
  membershipId: string,
  input: StaffRoleRequest
) {
  if (input.role !== 'owner' && await isFinalActiveOwner(pool, context.cafeId, membershipId)) {
    return 'last_owner'
  }

  const result = await pool.query<StaffMemberRow>(
    `
      with updated as (
        update public.cafe_memberships
        set role = $3,
            updated_at = now()
        where cafe_id = $1
          and id = $2
        returning id, user_id, role, status, created_at, updated_at
      )
      select
        updated.id as membership_id,
        users.id as user_id,
        users.email,
        users.display_name,
        updated.role,
        updated.status,
        updated.created_at,
        updated.updated_at
      from updated
      join public.admin_users as users on users.id = updated.user_id
    `,
    [context.cafeId, membershipId, input.role]
  )

  return result.rows[0] ? { ok: true, staffMember: toStaffMember(result.rows[0]) } : null
}

export async function updateStaffMemberStatus(
  pool: pg.Pool,
  context: CafeRequestContext,
  membershipId: string,
  input: StaffStatusRequest
) {
  if (
    input.status === 'deactivated' &&
    await isFinalActiveOwner(pool, context.cafeId, membershipId)
  ) {
    return 'last_owner'
  }

  const result = await pool.query<StaffMemberRow>(
    `
      with updated as (
        update public.cafe_memberships
        set status = $3,
            updated_at = now()
        where cafe_id = $1
          and id = $2
        returning id, user_id, role, status, created_at, updated_at
      )
      select
        updated.id as membership_id,
        users.id as user_id,
        users.email,
        users.display_name,
        updated.role,
        updated.status,
        updated.created_at,
        updated.updated_at
      from updated
      join public.admin_users as users on users.id = updated.user_id
    `,
    [context.cafeId, membershipId, input.status]
  )

  return result.rows[0] ? { ok: true, staffMember: toStaffMember(result.rows[0]) } : null
}
