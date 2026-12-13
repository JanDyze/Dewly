// Days are local calendar days written as yyyy-mm-dd, so they compare and sort as text.

const pad = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Today, or ?today=yyyy-mm-dd in demo mode. */
export function today(): string {
  const forced = new URLSearchParams(location.search).get('today')
  return forced && /^\d{4}-\d{2}-\d{2}$/.test(forced) ? forced : iso(new Date())
}

export function parse(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: string, n: number): string {
  const d = parse(day)
  d.setDate(d.getDate() + n)
  return iso(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000)
}

export const weekday = (day: string) => parse(day).getDay()

export function startOfMonth(day: string) {
  return day.slice(0, 8) + '01'
}

export function addMonths(day: string, n: number): string {
  const d = parse(startOfMonth(day))
  d.setMonth(d.getMonth() + n)
  return iso(d)
}

export function endOfMonth(day: string) {
  return addDays(addMonths(day, 1), -1)
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, o)
const short = fmt({ month: 'short', day: 'numeric' })
const long = fmt({ weekday: 'long', month: 'long', day: 'numeric' })
const withYear = fmt({ month: 'short', day: 'numeric', year: 'numeric' })
const monthName = fmt({ month: 'long', year: 'numeric' })
const monthOnly = fmt({ month: 'long' })
const dow = fmt({ weekday: 'short' })
const time = fmt({ hour: 'numeric', minute: '2-digit' })

export const shortDate = (day: string) => short.format(parse(day))
export const longDate = (day: string) => long.format(parse(day))
export const dateWithYear = (day: string) => withYear.format(parse(day))
export const monthLabel = (day: string) => monthName.format(parse(day))
export const monthOnlyLabel = (day: string) => monthOnly.format(parse(day))
export const dayOfWeek = (day: string) => dow.format(parse(day))
export const clock = (ts: string) => time.format(new Date(ts))

/** "Today", "Yesterday", "Tuesday" within the week, otherwise "Dec 3". */
export function relativeDay(day: string, now = today()): string {
  const n = daysBetween(day, now)
  if (n === 0) return 'Today'
  if (n === 1) return 'Yesterday'
  if (n > 1 && n < 7) return fmt({ weekday: 'long' }).format(parse(day))
  return parse(day).getFullYear() === parse(now).getFullYear() ? shortDate(day) : dateWithYear(day)
}

/** relativeDay for the middle of a sentence: "today", "yesterday", "on Tuesday", "on Dec 3". */
export function whenDay(day: string, now = today()): string {
  const r = relativeDay(day, now)
  return r === 'Today' || r === 'Yesterday' ? r.toLowerCase() : `on ${r}`
}

export function partOfDay(hour = new Date().getHours()): 'morning' | 'afternoon' | 'evening' | 'night' {
  if (hour < 5) return 'night'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  if (hour < 22) return 'evening'
  return 'night'
}
