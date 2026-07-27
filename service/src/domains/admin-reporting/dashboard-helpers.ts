type DashboardRangeInput = {
  fromTimestamp?: number | string | null
  toTimestamp?: number | string | null
  timezone?: string
}

type DateTimeParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

type DateOnlyParts = Pick<DateTimeParts, 'year' | 'month' | 'day'>

export type DashboardTrendPoint = {
  key: string
  label: string
  revenueCents: number
  orderCount: number
}

export type DashboardRange = ReturnType<typeof resolveDashboardRange>

const businessDayStartHour = 7
const defaultBusinessTimezone = 'Asia/Kolkata'
const formatterCache = new Map<string, Intl.DateTimeFormat>()

function normalizeBusinessTimezone(timezone?: string | null) {
  const candidate = timezone?.trim() || defaultBusinessTimezone

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date())
    return candidate
  } catch {
    return defaultBusinessTimezone
  }
}

function getPartsFormatter(timezone: string) {
  const key = `parts:${timezone}`

  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      })
    )
  }

  return formatterCache.get(key)!
}

function getDateLabelFormatter(timezone: string) {
  const key = `label:${timezone}`

  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.DateTimeFormat('en-IN', {
        timeZone: timezone,
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      })
    )
  }

  return formatterCache.get(key)!
}

export function getDateTimeParts(date: Date, timezone: string): DateTimeParts {
  const parts = getPartsFormatter(timezone).formatToParts(date)
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number.parseInt(part.value, 10)])
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second
  }
}

function getTimeZoneOffsetMs(date: Date, timezone: string) {
  const parts = getDateTimeParts(date, timezone)

  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    date.getTime()
  )
}

function zonedDateTimeToUtc(parts: DateTimeParts, timezone: string) {
  const utcGuess = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  )
  const offset = getTimeZoneOffsetMs(utcGuess, timezone)

  return new Date(utcGuess.getTime() - offset)
}

function addCivilDays(year: number, month: number, day: number, days: number) {
  const next = new Date(Date.UTC(year, month - 1, day + days))

  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate()
  }
}

function padDatePart(value: number) {
  return value.toString().padStart(2, '0')
}

function formatDateKey(parts: DateOnlyParts) {
  return `${parts.year}-${padDatePart(parts.month)}-${padDatePart(parts.day)}`
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map((part) => Number.parseInt(part, 10))

  if (!year || !month || !day) {
    return null
  }

  return { year, month, day }
}

function getBusinessDateParts(date: Date, timezone: string): DateOnlyParts {
  const parts = getDateTimeParts(date, timezone)

  if (parts.hour < businessDayStartHour) {
    return addCivilDays(parts.year, parts.month, parts.day, -1)
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day
  }
}

export function getBusinessDateKey(date: Date, timezone: string) {
  return formatDateKey(getBusinessDateParts(date, timezone))
}

function businessDateToRange(parts: DateOnlyParts, timezone: string) {
  const next = addCivilDays(parts.year, parts.month, parts.day, 1)
  const startAt = zonedDateTimeToUtc(
    {
      ...parts,
      hour: businessDayStartHour,
      minute: 0,
      second: 0
    },
    timezone
  )
  const endAt = zonedDateTimeToUtc(
    {
      ...next,
      hour: businessDayStartHour,
      minute: 0,
      second: 0
    },
    timezone
  )

  return { startAt, endAt }
}

function getBusinessDateLabel(dateKey: string, timezone: string) {
  const parsed = parseDateKey(dateKey)

  if (!parsed) {
    return dateKey
  }

  const labelDate = zonedDateTimeToUtc(
    {
      ...parsed,
      hour: 12,
      minute: 0,
      second: 0
    },
    timezone
  )

  return getDateLabelFormatter(timezone).format(labelDate)
}

function toUnixSeconds(date: Date) {
  return Math.floor(date.getTime() / 1000)
}

function parseUnixSeconds(value?: number | string | null) {
  if (value === undefined || value === null || value === '') {
    return null
  }

  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null
  }

  return Math.floor(parsed > 9999999999 ? parsed / 1000 : parsed)
}

function buildRangeLabel(fromDateKey: string, toDateKey: string, timezone: string) {
  const fromLabel = getBusinessDateLabel(fromDateKey, timezone)

  if (fromDateKey === toDateKey) {
    return fromLabel
  }

  return `${fromLabel} - ${getBusinessDateLabel(toDateKey, timezone)}`
}

function getTodayDashboardRange(timezone: string, isFallback = false) {
  const now = new Date()
  const today = getBusinessDateParts(now, timezone)
  const fromDate = formatDateKey(today)
  const { startAt, endAt } = businessDateToRange(today, timezone)

  return {
    timezone,
    fromDate,
    toDate: fromDate,
    fromTimestamp: toUnixSeconds(startAt),
    toTimestamp: toUnixSeconds(endAt),
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    label: getBusinessDateLabel(fromDate, timezone),
    isFallback
  }
}

export function resolveDashboardRange(options?: DashboardRangeInput) {
  const timezone = normalizeBusinessTimezone(options?.timezone)
  const fromTimestamp = parseUnixSeconds(options?.fromTimestamp)
  const toTimestamp = parseUnixSeconds(options?.toTimestamp)

  if (fromTimestamp === null && toTimestamp === null) {
    return getTodayDashboardRange(timezone)
  }

  if (fromTimestamp === null || toTimestamp === null || fromTimestamp >= toTimestamp) {
    return getTodayDashboardRange(timezone, true)
  }

  const startAt = new Date(fromTimestamp * 1000)
  const endAt = new Date(toTimestamp * 1000)

  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    return getTodayDashboardRange(timezone, true)
  }

  const displayEndAt = new Date(endAt.getTime() - 1)
  const fromDate = getBusinessDateKey(startAt, timezone)
  const toDate = getBusinessDateKey(displayEndAt, timezone)

  return {
    timezone,
    fromDate,
    toDate,
    fromTimestamp,
    toTimestamp,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    label: buildRangeLabel(fromDate, toDate, timezone),
    isFallback: false
  }
}

function getHourLabel(hour: number) {
  const suffix = hour >= 12 ? 'PM' : 'AM'
  const normalizedHour = hour % 12 === 0 ? 12 : hour % 12
  return `${normalizedHour} ${suffix}`
}

export function createStatusBreakdown() {
  return {
    placed: 0,
    preparing: 0,
    served: 0,
    cancelled: 0
  }
}

export function createTrendPoints(range: DashboardRange): DashboardTrendPoint[] {
  if (range.fromDate === range.toDate) {
    return Array.from({ length: 24 }, (_, index) => {
      const hour = (businessDayStartHour + index) % 24

      return {
        key: hour.toString(),
        label: getHourLabel(hour),
        revenueCents: 0,
        orderCount: 0
      }
    })
  }

  const from = parseDateKey(range.fromDate)
  const to = parseDateKey(range.toDate)

  if (!from || !to) {
    return []
  }

  const points: DashboardTrendPoint[] = []
  const cursor = new Date(Date.UTC(from.year, from.month - 1, from.day))
  const end = new Date(Date.UTC(to.year, to.month - 1, to.day))

  while (cursor.getTime() <= end.getTime()) {
    const key = formatDateKey({
      year: cursor.getUTCFullYear(),
      month: cursor.getUTCMonth() + 1,
      day: cursor.getUTCDate()
    })

    points.push({
      key,
      label: getBusinessDateLabel(key, range.timezone),
      revenueCents: 0,
      orderCount: 0
    })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return points
}

export function toIso(value: Date | string | null): string | null {
  if (value === null) return null
  return value instanceof Date ? value.toISOString() : value
}
