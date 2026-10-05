import { createHash } from 'node:crypto'

export function checksum(sql: string): string {
  return createHash('sha256').update(sql).digest('hex')
}

// Preserve recorded checksums; recognize only the equivalent LF/CRLF file
// representations so moving a checkout between platforms does not block it.
export function matchesMigrationChecksum(sql: string, recorded: string): boolean {
  const lf = sql.replace(/\r\n/g, '\n')
  return [sql, lf, lf.replace(/\n/g, '\r\n')].some((variant) => checksum(variant) === recorded)
}
