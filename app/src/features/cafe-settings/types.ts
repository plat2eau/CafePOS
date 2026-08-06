export type CafeSettingsFormState = {
  fieldErrors?: Record<string, string>
  message: string | null
  ok: boolean
}

export const initialCafeSettingsFormState: CafeSettingsFormState = {
  fieldErrors: {},
  message: null,
  ok: false
}
