export type SchemaReadinessCheck = {
  id: string
  label: string
  ok: boolean
  detail: string
}

export type SchemaReadinessReport = {
  ok: boolean
  checks: SchemaReadinessCheck[]
}
