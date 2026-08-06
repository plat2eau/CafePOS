import { describe, expect, test } from 'vitest'

import { sanitizeAuditMetadata } from '../../service/src/domains/audit-log/repository.js'

describe('audit log metadata', () => {
  test('removes secret-like keys before audit metadata is written', () => {
    expect(
      sanitizeAuditMetadata({
        authorization: 'Bearer token',
        nextStatus: 'completed',
        password: 'secret',
        refreshToken: 'refresh-token',
        tableId: '1'
      })
    ).toEqual({
      nextStatus: 'completed',
      tableId: '1'
    })
  })
})
