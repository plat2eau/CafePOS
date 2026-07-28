import { tableRequestSchema } from '@cafepos/backend-contract'

export function parseTableForm(formData: FormData) {
  return tableRequestSchema.safeParse({
    id: String(formData.get('id') ?? '').trim(),
    label: String(formData.get('label') ?? '').trim()
  })
}

export function toFieldErrors(error: { flatten: () => { fieldErrors: Record<string, string[]> } }) {
  const { fieldErrors } = error.flatten()

  return Object.fromEntries(
    Object.entries(fieldErrors).flatMap(([field, messages]) =>
      messages[0] ? [[field, messages[0]]] : []
    )
  )
}
