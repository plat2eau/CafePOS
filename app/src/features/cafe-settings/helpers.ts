import { updateCafeSettingsRequestSchema } from '@cafepos/backend-contract'

function getOptionalText(formData: FormData, name: string) {
  const value = formData.get(name)

  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()

  return trimmed.length > 0 ? trimmed : null
}

function getRequiredText(formData: FormData, name: string) {
  const value = formData.get(name)

  return typeof value === 'string' ? value.trim() : ''
}

function getOptionalNumber(formData: FormData, name: string) {
  const value = formData.get(name)

  if (typeof value !== 'string' || value.trim().length === 0) {
    return null
  }

  return Number(value)
}

export function parseCafeSettingsForm(formData: FormData) {
  return updateCafeSettingsRequestSchema.safeParse({
    name: getRequiredText(formData, 'name'),
    displayName: getOptionalText(formData, 'displayName'),
    address: getOptionalText(formData, 'address'),
    phone: getOptionalText(formData, 'phone'),
    receiptHeader: getOptionalText(formData, 'receiptHeader'),
    receiptFooter: getOptionalText(formData, 'receiptFooter'),
    upiId: getOptionalText(formData, 'upiId'),
    taxPercentage: getOptionalNumber(formData, 'taxPercentage'),
    taxRegistrationLabel: getOptionalText(formData, 'taxRegistrationLabel'),
    taxRegistrationNumber: getOptionalText(formData, 'taxRegistrationNumber'),
    currencyCode: getRequiredText(formData, 'currencyCode'),
    timezone: getRequiredText(formData, 'timezone')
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
