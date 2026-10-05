export function getTableQrUrl(path: string) {
  const origin = process.env.NEXT_PUBLIC_APP_ORIGIN?.trim() || window.location.origin
  return new URL(path, origin).href
}
