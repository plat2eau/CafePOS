import type pg from 'pg'

type Queryable = Pick<pg.Pool | pg.PoolClient, 'query'>

export type AuditActorType = 'admin' | 'support' | 'system'

export type WriteAuditEventInput = {
  action: string
  actorType: AuditActorType
  actorUserId?: string | null
  cafeId?: string | null
  entityId?: string | null
  entityType: string
  metadata?: Record<string, unknown>
  summary: string
}

export type AuditLogEntry = {
  id: string
  action: string
  actorType: AuditActorType
  actorUserId: string | null
  actorDisplayName: string | null
  actorEmail: string | null
  entityType: string
  entityId: string | null
  summary: string
  metadata: Record<string, unknown>
  createdAt: string
}

const blockedMetadataKeyPattern = /(authorization|cookie|password|secret|token)/i

export function sanitizeAuditMetadata(
  metadata: Record<string, unknown> = {}
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(metadata).filter(([key]) => !blockedMetadataKeyPattern.test(key))
  )
}

export async function writeAuditEvent(
  database: Queryable,
  input: WriteAuditEventInput
): Promise<{ id: string }> {
  const result = await database.query<{ id: string }>(
    `
      insert into public.audit_logs (
        cafe_id,
        actor_user_id,
        actor_type,
        action,
        entity_type,
        entity_id,
        summary,
        metadata
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
      returning id
    `,
    [
      input.cafeId ?? null,
      input.actorUserId ?? null,
      input.actorType,
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.summary,
      JSON.stringify(sanitizeAuditMetadata(input.metadata))
    ]
  )

  return { id: result.rows[0].id }
}

export async function listAuditEvents(
  database: Queryable,
  input: { cafeId: string; limit?: number }
): Promise<AuditLogEntry[]> {
  const limit = Math.min(Math.max(Math.floor(input.limit ?? 100), 1), 200)
  const result = await database.query<{
    id: string
    action: string
    actor_type: AuditActorType
    actor_user_id: string | null
    actor_display_name: string | null
    actor_email: string | null
    entity_type: string
    entity_id: string | null
    summary: string
    metadata: Record<string, unknown>
    created_at: Date
  }>(
    `
      select
        audit_logs.id,
        audit_logs.action,
        audit_logs.actor_type,
        audit_logs.actor_user_id,
        admin_users.display_name as actor_display_name,
        admin_users.email as actor_email,
        audit_logs.entity_type,
        audit_logs.entity_id,
        audit_logs.summary,
        audit_logs.metadata,
        audit_logs.created_at
      from public.audit_logs
      left join public.admin_users on admin_users.id = audit_logs.actor_user_id
      where audit_logs.cafe_id = $1
      order by audit_logs.created_at desc, audit_logs.id desc
      limit $2
    `,
    [input.cafeId, limit]
  )

  return result.rows.map((row) => ({
    id: row.id,
    action: row.action,
    actorType: row.actor_type,
    actorUserId: row.actor_user_id,
    actorDisplayName: row.actor_display_name,
    actorEmail: row.actor_email,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    metadata: row.metadata,
    createdAt: row.created_at.toISOString()
  }))
}
