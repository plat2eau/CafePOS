import pg from 'pg'
import { afterAll, describe, expect, test } from 'vitest'

import { listAuditEvents, writeAuditEvent } from '../../src/domains/audit-log/repository.js'
import { defaultCafeId } from '../../src/domains/tenancy/repository.js'
import { testDatabaseUrl } from './helpers.js'

const pool = new pg.Pool({
  connectionString: testDatabaseUrl,
  ssl: false
})

describe('audit log infrastructure', () => {
  afterAll(async () => {
    await pool.end()
  })

  test('writes append-only tenant-scoped audit events with sanitized metadata', async () => {
    const event = await writeAuditEvent(pool, {
      action: 'test.audit_event_created',
      actorType: 'system',
      cafeId: defaultCafeId,
      entityId: 'test-entity',
      entityType: 'test_entity',
      metadata: {
        nextStatus: 'completed',
        password: 'do-not-store'
      },
      summary: 'Audit log test event.'
    })
    const result = await pool.query<{
      action: string
      cafe_id: string
      metadata: Record<string, unknown>
    }>('select action, cafe_id, metadata from public.audit_logs where id = $1', [event.id])

    expect(result.rows[0]).toEqual({
      action: 'test.audit_event_created',
      cafe_id: defaultCafeId,
      metadata: {
        nextStatus: 'completed'
      }
    })
    await expect(
      pool.query('update public.audit_logs set summary = $2 where id = $1', [
        event.id,
        'Updated summary.'
      ])
    ).rejects.toThrow()

    await expect(
      listAuditEvents(pool, { cafeId: defaultCafeId, limit: 1 })
    ).resolves.toEqual([
      expect.objectContaining({
        action: 'test.audit_event_created',
        entityId: 'test-entity',
        entityType: 'test_entity',
        summary: 'Audit log test event.'
      })
    ])
  })
})
