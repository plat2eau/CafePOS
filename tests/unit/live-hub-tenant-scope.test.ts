import { EventEmitter } from 'node:events'

import { describe, expect, it } from 'vitest'
import type { WebSocket } from 'ws'

import { LiveHub } from '../../service/src/live/hub.js'

class FakeSocket extends EventEmitter {
  readonly readyState = 1
  readonly sent: string[] = []

  ping() {
    return undefined
  }

  send(payload: string) {
    this.sent.push(payload)
  }

  terminate() {
    return undefined
  }
}

function asSocket(socket: FakeSocket) {
  return socket as unknown as WebSocket
}

describe('LiveHub tenant scope', () => {
  it('sends admin and table events only to matching cafe clients', () => {
    const hub = new LiveHub({ heartbeatIntervalMs: 60_000 })
    const adminA = new FakeSocket()
    const adminB = new FakeSocket()
    const tableA = new FakeSocket()
    const tableB = new FakeSocket()

    hub.addAdminClient(asSocket(adminA), '44444444-4444-4444-8444-444444444444')
    hub.addAdminClient(asSocket(adminB), '55555555-5555-4555-8555-555555555555')
    hub.addTableClient(asSocket(tableA), {
      cafeId: '44444444-4444-4444-8444-444444444444',
      tableId: 'phase-03-table'
    })
    hub.addTableClient(asSocket(tableB), {
      cafeId: '55555555-5555-4555-8555-555555555555',
      tableId: 'phase-03-table'
    })

    hub.broadcastAdminOverviewChanged({
      cafeId: '44444444-4444-4444-8444-444444444444',
      reason: 'order_status_updated'
    })
    hub.broadcastTableOrdersChanged({
      cafeId: '44444444-4444-4444-8444-444444444444',
      tableId: 'phase-03-table',
      sessionId: null
    })

    expect(adminA.sent).toHaveLength(1)
    expect(adminB.sent).toHaveLength(0)
    expect(tableA.sent).toHaveLength(1)
    expect(tableB.sent).toHaveLength(0)
    expect(JSON.parse(adminA.sent[0] ?? '{}')).toMatchObject({
      cafeId: '44444444-4444-4444-8444-444444444444',
      type: 'admin.overview.changed'
    })
    expect(JSON.parse(tableA.sent[0] ?? '{}')).toMatchObject({
      cafeId: '44444444-4444-4444-8444-444444444444',
      tableId: 'phase-03-table',
      type: 'table.orders.changed'
    })
    expect(hub.getCafeConnectionCount('44444444-4444-4444-8444-444444444444')).toBe(2)
    expect(hub.getCafeConnectionCount('55555555-5555-4555-8555-555555555555')).toBe(2)
    expect(hub.getCafeConnectionCount('66666666-6666-4666-8666-666666666666')).toBe(0)

    hub.close()
  })
})
