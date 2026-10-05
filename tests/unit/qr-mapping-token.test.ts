import { expect, test } from 'vitest'
import { parseQrMappingToken } from '../../app/src/features/table-management/qr-mapping-helpers'
const token = '11111111-1111-4111-8111-111111111111'
test('extracts UUIDs and links without fetching supplied hosts', () => {
  for (const input of [token, ` ${token.toUpperCase()} `, `/q/${token}`, `https://example.com/q/${token}?x=1#demo`]) expect(parseQrMappingToken(input)).toBe(token)
  for (const input of ['invalid', '/q/not-a-uuid', `https://example.com/table/${token}`, `/q/${token}/other`, '']) expect(parseQrMappingToken(input)).toBeNull()
})
