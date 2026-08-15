export type PrintPagePath = '/print/kot' | '/print/receipt'

export function buildPrintPageUrl(path: PrintPagePath, token: string, origin: string) {
  const url = new URL(path, origin)
  url.searchParams.set('token', token)

  return url.toString()
}

export function buildCurrentOriginPrintPageUrl(path: PrintPagePath, token: string) {
  return buildPrintPageUrl(path, token, window.location.origin)
}
