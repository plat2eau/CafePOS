export type OwnerActivityEvent = {
  id: string
  action: string
  actorType: 'admin' | 'support' | 'system'
  actorUserId: string | null
  actorDisplayName: string | null
  actorEmail: string | null
  entityType: string
  entityId: string | null
  summary: string
  metadata: Record<string, unknown>
  createdAt: string
}

export type OwnerActivityPage = {
  events: OwnerActivityEvent[]
  nextCursor: string | null
}
