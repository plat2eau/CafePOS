import type { LiveEvent } from '@cafepos/backend-contract'
import type { WebSocket } from 'ws'

const openSocketReadyState = 1
const defaultHeartbeatIntervalMs = 25_000

type LiveHubLogger = {
  debug(bindings: Record<string, unknown>, message: string): void
  info(bindings: Record<string, unknown>, message: string): void
  warn(bindings: Record<string, unknown>, message: string): void
}

type BaseClient = {
  isAlive: boolean
  kind: 'admin' | 'table'
  socket: WebSocket
}

type AdminClient = BaseClient & {
  cafeId: string
  kind: 'admin'
}

type TableClient = BaseClient & {
  cafeId: string
  kind: 'table'
  tableId: string
}

type LiveClient = AdminClient | TableClient

type LiveHubOptions = {
  heartbeatIntervalMs?: number
  logger?: LiveHubLogger
}

export class LiveHub {
  private readonly adminClients = new Set<AdminClient>()
  private heartbeatInterval: NodeJS.Timeout | null = null
  private readonly heartbeatIntervalMs: number
  private readonly logger?: LiveHubLogger
  private readonly tableClients = new Set<TableClient>()

  constructor(options: LiveHubOptions = {}) {
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? defaultHeartbeatIntervalMs
    this.logger = options.logger
  }

  addAdminClient(socket: WebSocket, cafeId: string) {
    const client: AdminClient = { cafeId, isAlive: true, kind: 'admin', socket }
    this.adminClients.add(client)
    this.registerClient(client)
  }

  addTableClient(socket: WebSocket, input: { cafeId: string; tableId: string }) {
    const client: TableClient = {
      cafeId: input.cafeId,
      isAlive: true,
      kind: 'table',
      socket,
      tableId: input.tableId
    }
    this.tableClients.add(client)
    this.registerClient(client)
  }

  close() {
    this.stopHeartbeat('server_shutdown')

    for (const client of this.clients()) {
      client.socket.removeAllListeners('pong')
    }

    this.adminClients.clear()
    this.tableClients.clear()
  }

  getConnectionCount() {
    return this.adminClients.size + this.tableClients.size
  }

  getCafeConnectionCount(cafeId: string) {
    return this.clients().filter((client) => client.cafeId === cafeId).length
  }

  hasHeartbeat() {
    return this.heartbeatInterval !== null
  }

  private registerClient(client: LiveClient) {
    const route = this.clientRoute(client)

    client.socket.on('pong', () => {
      client.isAlive = true
    })

    client.socket.on('close', () => {
      this.removeClient(client, 'close')
    })

    client.socket.on('error', () => {
      this.removeClient(client, 'error')
    })

    this.logger?.info(
      {
        connectionType: 'websocket',
        heartbeatIntervalMs: this.heartbeatIntervalMs,
        route
      },
      'Live websocket connected'
    )
    this.startHeartbeat()
  }

  private removeClient(client: LiveClient, reason: string) {
    const removed = client.kind === 'admin'
      ? this.adminClients.delete(client)
      : this.tableClients.delete(client)

    if (!removed) {
      return
    }

    this.logger?.info(
      {
        connectionType: 'websocket',
        reason,
        remainingConnections: this.getConnectionCount(),
        route: this.clientRoute(client)
      },
      'Live websocket disconnected'
    )

    if (this.getConnectionCount() === 0) {
      this.stopHeartbeat('no_clients')
    }
  }

  private startHeartbeat() {
    if (this.heartbeatInterval) {
      return
    }

    this.heartbeatInterval = setInterval(() => {
      this.pingClients()
    }, this.heartbeatIntervalMs)
    this.heartbeatInterval.unref()

    this.logger?.info(
      {
        connectionType: 'websocket',
        heartbeatIntervalMs: this.heartbeatIntervalMs
      },
      'Live websocket heartbeat started'
    )
  }

  private stopHeartbeat(reason: string) {
    if (!this.heartbeatInterval) {
      return
    }

    clearInterval(this.heartbeatInterval)
    this.heartbeatInterval = null
    this.logger?.info(
      {
        connectionType: 'websocket',
        reason
      },
      'Live websocket heartbeat stopped'
    )
  }

  private pingClients() {
    for (const client of this.clients()) {
      if (client.socket.readyState !== openSocketReadyState) {
        this.removeClient(client, 'not_open')
        continue
      }

      if (!client.isAlive) {
        this.logger?.warn(
          {
            connectionType: 'websocket',
            route: this.clientRoute(client)
          },
          'Terminating dead live websocket'
        )
        client.socket.terminate()
        this.removeClient(client, 'heartbeat_timeout')
        continue
      }

      client.isAlive = false
      client.socket.ping()
      this.logger?.debug(
        {
          connectionType: 'websocket',
          route: this.clientRoute(client)
        },
        'Sent live websocket heartbeat ping'
      )
    }
  }

  broadcastAdminOverviewChanged(input: string | { cafeId?: string; reason: string }) {
    const cafeId = typeof input === 'string' ? undefined : input.cafeId
    const reason = typeof input === 'string' ? input : input.reason

    this.sendToAdmins(cafeId, {
      type: 'admin.overview.changed',
      changedAt: new Date().toISOString(),
      cafeId,
      reason
    })
  }

  broadcastAdminAuthInvalid() {
    this.sendToAdmins(undefined, {
      type: 'admin.auth.invalid',
      changedAt: new Date().toISOString()
    })
  }

  broadcastTableOrdersChanged(input: {
    cafeId?: string
    sessionId?: string | null
    tableId: string
  }) {
    this.sendToTable(input, {
      type: 'table.orders.changed',
      changedAt: new Date().toISOString(),
      cafeId: input.cafeId,
      tableId: input.tableId,
      sessionId: input.sessionId ?? null
    })
  }

  broadcastTableSessionChanged(input: {
    cafeId?: string
    sessionId?: string | null
    tableId: string
  }) {
    this.sendToTable(input, {
      type: 'table.session.changed',
      changedAt: new Date().toISOString(),
      cafeId: input.cafeId,
      tableId: input.tableId,
      sessionId: input.sessionId ?? null
    })
  }

  private sendToAdmins(cafeId: string | undefined, event: LiveEvent) {
    for (const client of this.adminClients) {
      if (cafeId && client.cafeId !== cafeId) {
        continue
      }

      this.send(client.socket, event)
    }
  }

  private sendToTable(input: { cafeId?: string; tableId: string }, event: LiveEvent) {
    for (const client of this.tableClients) {
      if (client.tableId === input.tableId && (!input.cafeId || client.cafeId === input.cafeId)) {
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

  private clients(): LiveClient[] {
    return [...this.adminClients, ...this.tableClients]
  }

  private clientRoute(client: LiveClient) {
    if (client.kind === 'admin') {
      return '/live/admin'
    }

    return '/live/tables/:tableId'
  }
}
