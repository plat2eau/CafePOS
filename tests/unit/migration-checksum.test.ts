import { describe, expect, test } from 'vitest'
import { checksum, matchesMigrationChecksum } from '../../service/src/db/migration-checksum'

describe('migration checksums across platforms', () => {
  const lf = 'create table example (id integer);\n-- historical migration\n'
  const crlf = lf.replace(/\n/g, '\r\n')
  test('accepts original and equivalent LF/CRLF checksums in both directions', () => {
    for (const sql of [lf, crlf]) {
      for (const recorded of [checksum(lf), checksum(crlf)]) {
        expect(matchesMigrationChecksum(sql, recorded)).toBe(true)
      }
    }
  })
  test('still rejects SQL, comment, whitespace, and trailing-newline changes', () => {
    for (const modified of [lf.replace('integer', 'text'), lf.replace('historical', 'edited'), lf + ' ', lf.trimEnd()]) {
      expect(matchesMigrationChecksum(modified, checksum(lf))).toBe(false)
      expect(matchesMigrationChecksum(modified, checksum(crlf))).toBe(false)
    }
  })
})
