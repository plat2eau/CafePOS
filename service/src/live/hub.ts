import type { LiveEvent } from '@cafepos/backend-contract'
import type { WebSocket } from 'ws'

const openSocketReadyState = 1

type AdminClient = {
  socket: WebSocket
}

type TableClient = {
  socket: WebSocket
  tableId: string
}

export class LiveHub {
  private readonly adminClients = new Set<AdminClient>()
  private readonly tableClients = new Set<TableClient>()

  addAdminClient(socket: WebSocket) {
    const client = { socket }
    this.adminClients.add(client)

    socket.on('close', () => {
      this.adminClients.delete(client)
    })

    socket.on('error', () => {
      this.adminClients.delete(client)
    })
  }

  addTableClient(socket: WebSocket, tableId: string) {
    const client = { socket, tableId }
    this.tableClients.add(client)

    socket.on('close', () => {
      this.tableClients.delete(client)
    })

    socket.on('error', () => {
      this.tableClients.delete(client)
    })
  }

  broadcastAdminOverviewChanged(reason: string) {
    this.sendToAdmins({
      type: 'admin.overview.changed',
      changedAt: new Date().toISOString(),
      reason
    })
  }

  broadcastAdminAuthInvalid() {
    this.sendToAdmins({
      type: 'admin.auth.invalid',
      changedAt: new Date().toISOString()
    })
  }

  broadcastTableOrdersChanged(input: { sessionId?: string | null; tableId: string }) {
    this.sendToTable(input.tableId, {
      type: 'table.orders.changed',
      changedAt: new Date().toISOString(),
      tableId: input.tableId,
      sessionId: input.sessionId ?? null
    })
  }

  broadcastTableSessionChanged(input: { sessionId?: string | null; tableId: string }) {
    this.sendToTable(input.tableId, {
      type: 'table.session.changed',
      changedAt: new Date().toISOString(),
      tableId: input.tableId,
      sessionId: input.sessionId ?? null
    })
  }

  private sendToAdmins(event: LiveEvent) {
    for (const client of this.adminClients) {
      this.send(client.socket, event)
    }
  }

  private sendToTable(tableId: string, event: LiveEvent) {
    for (const client of this.tableClients) {
      if (client.tableId === tableId) {
        this.send(client.socket, event)
      }
    }
  }

  private send(socket: WebSocket, event: LiveEvent) {
    if (socket.readyState !== openSocketReadyState) {
      return
    }

    socket.send(JSON.stringify(event))
  }
}
