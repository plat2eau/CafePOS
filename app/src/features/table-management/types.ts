export type TableFormState = {
  fieldErrors?: Record<string, string>
  message: string | null
  ok: boolean
}

export const initialTableFormState: TableFormState = {
  fieldErrors: {},
  message: null,
  ok: false
}
