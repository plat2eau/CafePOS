import { randomBytes } from 'node:crypto'

type Ticket =
  | {
      expiresAt: number
      kind: 'admin'
    }
  | {
      expiresAt: number
      kind: 'table'
      tableId: string
    }

type TicketInput =
  | {
      kind: 'admin'
    }
  | {
      kind: 'table'
      tableId: string
    }

export type ConsumedLiveTicket =
  | {
      kind: 'admin'
    }
  | {
      kind: 'table'
      tableId: string
    }

const ticketTtlMs = 30_000

export class LiveTicketStore {
  private readonly tickets = new Map<string, Ticket>()

  createAdminTicket() {
    return this.createTicket({ kind: 'admin' })
  }

  createTableTicket(tableId: string) {
    return this.createTicket({ kind: 'table', tableId })
  }

  consumeTicket(ticketValue: string): ConsumedLiveTicket | null {
    this.pruneExpiredTickets()
    const ticket = this.tickets.get(ticketValue)

    if (!ticket || ticket.expiresAt <= Date.now()) {
      this.tickets.delete(ticketValue)
      return null
    }

    this.tickets.delete(ticketValue)

    if (ticket.kind === 'admin') {
      return { kind: 'admin' }
    }

    return {
      kind: 'table',
      tableId: ticket.tableId
    }
  }

  private createTicket(ticket: TicketInput) {
    this.pruneExpiredTickets()
    const value = randomBytes(32).toString('base64url')
    const expiresAt = Date.now() + ticketTtlMs

    this.tickets.set(value, {
      ...ticket,
      expiresAt
    } as Ticket)

    return {
      ticket: value,
      expiresAt: new Date(expiresAt).toISOString()
    }
  }

  private pruneExpiredTickets() {
    const now = Date.now()

    for (const [value, ticket] of this.tickets) {
      if (ticket.expiresAt <= now) {
        this.tickets.delete(value)
      }
    }
  }
}
