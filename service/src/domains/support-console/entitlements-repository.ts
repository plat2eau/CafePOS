import type { CafeAccountFeature } from '@cafepos/backend-contract'
import type pg from 'pg'

import {
  cafeFeatureDefinitions,
  type CafeFeatureKey
} from '../entitlements/feature-definitions.js'
import { getCafeFeatureEntitlements } from '../entitlements/features.js'

export type SupportCafeEntitlementLimitsInput = {
  activeLiveSessionLimit?: number | null
  maxActiveMenuCategories?: number | null
  maxActiveMenuItems?: number | null
  maxActiveTables?: number | null
  maxStaffUsers?: number | null
  monthlyServiceSessionLimit?: number | null
  websocketConnectionLimit?: number | null
}

export type SupportCafeFeatureEntitlementsInput = Partial<Record<CafeFeatureKey, boolean | null>>

export type UpdateSupportCafeEntitlementsInput = {
  features?: SupportCafeFeatureEntitlementsInput
  limits?: SupportCafeEntitlementLimitsInput
  notes?: string | null
}

type SupportEntitlementsRow = {
  active_live_session_limit: number | null
  max_active_menu_categories: number | null
  max_active_menu_items: number | null
  max_active_tables: number | null
  max_staff_users: number | null
  monthly_service_session_limit: number | null
  notes: string | null
  websocket_connection_limit: number | null
}

function mapEntitlements(row: SupportEntitlementsRow | null, features: CafeAccountFeature[]) {
  return {
    activeLiveSessionLimit: row?.active_live_session_limit ?? null,
    features,
    maxActiveMenuCategories: row?.max_active_menu_categories ?? null,
    maxActiveMenuItems: row?.max_active_menu_items ?? null,
    maxActiveTables: row?.max_active_tables ?? null,
    maxStaffUsers: row?.max_staff_users ?? null,
    monthlyServiceSessionLimit: row?.monthly_service_session_limit ?? null,
    notes: row?.notes ?? null,
    websocketConnectionLimit: row?.websocket_connection_limit ?? null
  }
}

async function selectEntitlements(client: pg.Pool | pg.PoolClient, cafeId: string) {
  return client.query<SupportEntitlementsRow>(
    `
      select
        max_staff_users,
        max_active_tables,
        max_active_menu_categories,
        max_active_menu_items,
        monthly_service_session_limit,
        active_live_session_limit,
        websocket_connection_limit,
        notes
      from public.cafe_entitlements
      where cafe_id = $1
      limit 1
    `,
    [cafeId]
  )
}

export async function getSupportCafeEntitlements(pool: pg.Pool, cafeId: string) {
  const [result, features] = await Promise.all([
    selectEntitlements(pool, cafeId),
    getCafeFeatureEntitlements(pool, cafeId)
  ])

  return mapEntitlements(result.rows[0] ?? null, features)
}

async function updateFeatureOverrides(
  client: pg.PoolClient,
  cafeId: string,
  features: SupportCafeFeatureEntitlementsInput,
  notes: string | null | undefined
) {
  const shouldUpdateNotes = notes !== undefined

  for (const definition of cafeFeatureDefinitions) {
    const enabled = features[definition.key]

    if (enabled === undefined) continue

    if (enabled === null) {
      await client.query(
        `
          delete from public.cafe_feature_entitlement_overrides
          where cafe_id = $1
            and feature_key = $2
        `,
        [cafeId, definition.dbKey]
      )
      continue
    }

    await client.query(
      `
        insert into public.cafe_feature_entitlement_overrides (
          cafe_id,
          feature_key,
          enabled,
          notes
        )
        values ($1, $2, $3, $4)
        on conflict (cafe_id, feature_key) do update
        set enabled = excluded.enabled,
            notes = case
              when $5::boolean then excluded.notes
              else public.cafe_feature_entitlement_overrides.notes
            end,
            updated_at = now()
      `,
      [
        cafeId,
        definition.dbKey,
        enabled,
        shouldUpdateNotes ? notes ?? null : null,
        shouldUpdateNotes
      ]
    )
  }
}

export async function updateSupportCafeEntitlements(
  pool: pg.Pool,
  cafeId: string,
  input: UpdateSupportCafeEntitlementsInput
) {
  const client = await pool.connect()

  try {
    await client.query('begin')
    const current = await selectEntitlements(client, cafeId)
    const cafe = await client.query<{ id: string }>(
      'select id from public.cafes where id = $1',
      [cafeId]
    )
    const row = current.rows[0] ?? null

    if (!cafe.rows[0]) {
      await client.query('rollback')
      return null
    }

    const limits = input.limits ?? {}
    await client.query(
      `
        insert into public.cafe_entitlements (
          cafe_id,
          max_staff_users,
          max_active_tables,
          max_active_menu_categories,
          max_active_menu_items,
          monthly_service_session_limit,
          active_live_session_limit,
          websocket_connection_limit,
          notes
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        on conflict (cafe_id) do update
        set max_staff_users = excluded.max_staff_users,
            max_active_tables = excluded.max_active_tables,
            max_active_menu_categories = excluded.max_active_menu_categories,
            max_active_menu_items = excluded.max_active_menu_items,
            monthly_service_session_limit = excluded.monthly_service_session_limit,
            active_live_session_limit = excluded.active_live_session_limit,
            websocket_connection_limit = excluded.websocket_connection_limit,
            notes = excluded.notes,
            updated_at = now()
      `,
      [
        cafeId,
        limits.maxStaffUsers === undefined ? row?.max_staff_users ?? null : limits.maxStaffUsers,
        limits.maxActiveTables === undefined
          ? row?.max_active_tables ?? null
          : limits.maxActiveTables,
        limits.maxActiveMenuCategories === undefined
          ? row?.max_active_menu_categories ?? null
          : limits.maxActiveMenuCategories,
        limits.maxActiveMenuItems === undefined
          ? row?.max_active_menu_items ?? null
          : limits.maxActiveMenuItems,
        limits.monthlyServiceSessionLimit === undefined
          ? row?.monthly_service_session_limit ?? null
          : limits.monthlyServiceSessionLimit,
        limits.activeLiveSessionLimit === undefined
          ? row?.active_live_session_limit ?? null
          : limits.activeLiveSessionLimit,
        limits.websocketConnectionLimit === undefined
          ? row?.websocket_connection_limit ?? null
          : limits.websocketConnectionLimit,
        input.notes === undefined ? row?.notes ?? null : input.notes
      ]
    )
    await updateFeatureOverrides(client, cafeId, input.features ?? {}, input.notes)
    await client.query('commit')

    return getSupportCafeEntitlements(pool, cafeId)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
