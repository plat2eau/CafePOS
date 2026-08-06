import { randomBytes } from 'node:crypto'

type Ticket =
  | {
      cafeId: string
      expiresAt: number
      kind: 'admin'
    }
  | {
      cafeId: string
      expiresAt: number
      kind: 'table'
      tableId: string
    }

type TicketInput =
  | {
      cafeId: string
      kind: 'admin'
    }
  | {
      cafeId: string
      kind: 'table'
      tableId: string
    }

export type ConsumedLiveTicket =
  | {
      cafeId: string
      kind: 'admin'
    }
  | {
      cafeId: string
      kind: 'table'
      tableId: string
    }

const ticketTtlMs = 30_000

export class LiveTicketStore {
  private readonly tickets = new Map<string, Ticket>()

  createAdminTicket(cafeId: string) {
    return this.createTicket({ cafeId, kind: 'admin' })
  }

  getActiveTicketCount(cafeId: string) {
    this.pruneExpiredTickets()
    let count = 0

    for (const ticket of this.tickets.values()) {
      if (ticket.cafeId === cafeId) {
        count += 1
      }
    }

    return count
  }

  createTableTicket(input: { cafeId: string; tableId: string }) {
    return this.createTicket({ cafeId: input.cafeId, kind: 'table', tableId: input.tableId })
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
      return { cafeId: ticket.cafeId, kind: 'admin' }
    }

    return {
      cafeId: ticket.cafeId,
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
