import { expect, test, vi } from 'vitest'

import { loadConfig } from '../../service/src/infra/config/env.js'
import { createDatabase } from '../../service/src/infra/postgres/pool.js'

test('handles idle connection errors without throwing or logging client details', async () => {
  const logger = { error: vi.fn() }
  const database = createDatabase(
    loadConfig({ DATABASE_URL: 'postgres://localhost/cafepos_test' }),
    logger
  )
  const error = Object.assign(new Error('read ETIMEDOUT'), {
    code: 'ETIMEDOUT',
    client: { connectionParameters: { password: 'private-password' } }
  })

  try {
    expect(() => database.pool.emit('error', error)).not.toThrow()
    expect(logger.error).toHaveBeenCalledWith(
      { databaseError: { name: 'Error', message: 'read ETIMEDOUT', code: 'ETIMEDOUT' } },
      'Idle database connection failed; removed from pool'
    )
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain('private-password')
    // The handler remains registered for subsequent failures.
    expect(() => database.pool.emit('error', error)).not.toThrow()
    expect(logger.error).toHaveBeenCalledTimes(2)
  } finally {
    await database.close()
  }
})
