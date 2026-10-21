import { tableRequestSchema } from '@cafepos/backend-contract'

export function parseTableForm(formData: FormData) {
  return tableRequestSchema.safeParse({
    label: String(formData.get('label') ?? '').trim(),
    ...(formData.has('qrCode') ? { qrCode: String(formData.get('qrCode') ?? '').trim() || (formData.has('tableId') ? null : undefined) } : {})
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
