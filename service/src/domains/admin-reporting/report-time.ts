const businessDayStartHour = 7
const defaultTimezone = 'Asia/Kolkata'

type DateParts = {
  day: number
  hour: number
  minute: number
  month: number
  second: number
  year: number
}

function normalizeTimezone(timezone?: string | null) {
  const candidate = timezone?.trim() || defaultTimezone

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate }).format(new Date())
    return candidate
  } catch {
    return defaultTimezone
  }
}

function getDateTimeParts(date: Date, timezone: string): DateParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number.parseInt(part.value, 10)])
  ) as Record<keyof DateParts, number>

  return values
}

function timeZoneOffsetMs(date: Date, timezone: string) {
  const parts = getDateTimeParts(date, timezone)

  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
    date.getTime()
  )
}

function zonedDateTimeToUtc(parts: DateParts, timezone: string) {
  const utcGuess = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  )

  return new Date(utcGuess.getTime() - timeZoneOffsetMs(utcGuess, timezone))
}

function parseDateKey(value?: string | null) {
  const [year, month, day] = String(value ?? '').split('-').map((part) => Number.parseInt(part, 10))

  return year && month && day ? { year, month, day } : null
}

function addCivilDays(parts: Pick<DateParts, 'day' | 'month' | 'year'>, days: number) {
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))

  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate()
  }
}

function formatDateKey(parts: Pick<DateParts, 'day' | 'month' | 'year'>) {
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
}

function businessDateForNow(timezone: string) {
  const parts = getDateTimeParts(new Date(), timezone)
  const date = parts.hour < businessDayStartHour ? addCivilDays(parts, -1) : parts

  return formatDateKey(date)
}

export function resolveBusinessDayRange(input: { date?: string | null; timezone?: string | null }) {
  const timezone = normalizeTimezone(input.timezone)
  const dateKey = parseDateKey(input.date) ? input.date! : businessDateForNow(timezone)
  const start = parseDateKey(dateKey)!
  const end = addCivilDays(start, 1)
  const startAt = zonedDateTimeToUtc(
    { ...start, hour: businessDayStartHour, minute: 0, second: 0 },
    timezone
  )
  const endAt = zonedDateTimeToUtc(
    { ...end, hour: businessDayStartHour, minute: 0, second: 0 },
    timezone
  )

  return {
    date: dateKey,
    endAt: endAt.toISOString(),
    generatedAt: new Date().toISOString(),
    startAt: startAt.toISOString(),
    timezone
  }
}
