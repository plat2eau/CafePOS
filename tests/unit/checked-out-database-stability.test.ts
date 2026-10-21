import pg from 'pg'
import { expect, test, vi } from 'vitest'

import { loadConfig } from '../../service/src/infra/config/env.js'
import { createDatabase } from '../../service/src/infra/postgres/pool.js'

// Use the real pg pool and client error handling, replacing only network setup.
class NetworklessClient extends pg.Client {
  connect(callback: (error?: Error) => void): void {
    queueMicrotask(() => callback())
  }

  end(callback?: () => void): Promise<void> {
    queueMicrotask(() => {
      this.emit('end')
      callback?.()
    })
    return Promise.resolve()
  }

  failConnection(error: Error) {
    // This is the installed pg client's transport-error path.
    ;(this as unknown as { _handleErrorEvent(error: Error): void })._handleErrorEvent(error)
  }
}

test('checked-out transport errors survive, fail queries and discard the client on release', async () => {
  const logger = { error: vi.fn() }
  const database = createDatabase(loadConfig({ DATABASE_URL: 'postgres://localhost/test' }), logger)
  ;(database.pool as unknown as { Client: typeof pg.Client }).Client = NetworklessClient
  const client = await database.pool.connect() as NetworklessClient
  let released = false

  try {
    const failure = Object.assign(new Error('read ETIMEDOUT'), { code: 'ETIMEDOUT' })
    const pendingQuery = client.query('select 1')
    const rejectedQuery = expect(pendingQuery).rejects.toThrow('read ETIMEDOUT')
    expect(() => client.failConnection(failure)).not.toThrow()
    await rejectedQuery
    await expect(client.query('select 1')).rejects.toThrow('not queryable')
    expect(logger.error).toHaveBeenCalled()
    client.release()
    released = true
    expect(database.pool.totalCount).toBe(0)

    const replacement = await database.pool.connect()
    expect(replacement).not.toBe(client)
    replacement.release()
    // Repeated acquisition must not accumulate error listeners.
    for (let index = 0; index < 12; index++) {
      const reused = await database.pool.connect()
      expect(reused).toBe(replacement)
      expect(reused.listenerCount('error')).toBe(1)
      reused.release()
    }
  } finally {
    if (!released) client.release(true)
    await database.close()
  }
})
