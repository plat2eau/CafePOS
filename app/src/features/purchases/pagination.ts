export const DEFAULT_PURCHASE_PAGE = 1
export const DEFAULT_PURCHASE_PAGE_SIZE = 10

export type PurchasePageSearchParams = Record<string, string | string[] | undefined>

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function parsePurchasePaginationParams(searchParams: PurchasePageSearchParams) {
  return {
    page: positiveInteger(firstParam(searchParams.page), DEFAULT_PURCHASE_PAGE),
    pageSize: positiveInteger(firstParam(searchParams.pageSize), DEFAULT_PURCHASE_PAGE_SIZE)
  }
}
