export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }

  const text = String(value)

  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function buildCsv(headers: readonly string[], rows: readonly unknown[][]): string {
  return [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(','))
  ].join('\n')
}
