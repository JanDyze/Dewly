// Routines: which steps are due on a day, which were done, and how the last weeks went.
// A step counts as missed only on a past day it was due and already existed.

import { addDays, today, weekday } from './dates'
import type { Log, Slot, Step } from './types'

export const SLOTS: { key: Slot; label: string; icon: string }[] = [
  { key: 'am', label: 'Morning', icon: 'sun' },
  { key: 'pm', label: 'Evening', icon: 'moon' },
]

export const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
export const WEEKDAY_NAMES = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

/** "Every day", "Weekdays", "Mon, Wed, Fri"… */
export function daysLabel(days: number[]): string {
  const s = [...days].sort()
  if (s.length === 7) return 'Every day'
  if (s.join() === '1,2,3,4,5') return 'Weekdays'
  if (s.join() === '0,6') return 'Weekends'
  if (s.length === 1) return `${WEEKDAY_NAMES[s[0]]} only`
  const short = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return s.map((d) => short[d]).join(', ')
}

export function stepsFor(steps: Step[], slot: Slot): Step[] {
  return steps.filter((s) => s.slot === slot).sort((a, b) => a.sort - b.sort)
}

/** The steps due in a slot on a day (active, scheduled that weekday, and made by then). */
export function due(steps: Step[], day: string, slot: Slot): Step[] {
  const dow = weekday(day)
  return stepsFor(steps, slot).filter((s) => s.active && s.days.includes(dow) && s.created_at.slice(0, 10) <= day)
}

export const isDone = (logs: Log[], stepId: string, day: string) => logs.some((l) => l.step_id === stepId && l.day === day)

export type SlotDay = { due: number; done: number }

export function slotDay(steps: Step[], logs: Log[], day: string, slot: Slot): SlotDay {
  const list = due(steps, day, slot)
  return { due: list.length, done: list.filter((s) => isDone(logs, s.id, day)).length }
}

export type HistoryDay = { day: string; am: SlotDay; pm: SlotDay }

/** The last `n` days, oldest first. */
export function history(steps: Step[], logs: Log[], n: number, end = today()): HistoryDay[] {
  const out: HistoryDay[] = []
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(end, -i)
    out.push({ day, am: slotDay(steps, logs, day, 'am'), pm: slotDay(steps, logs, day, 'pm') })
  }
  return out
}

/** Completed routines (every due step ticked) and missed ones over the last `n` days; today never counts as missed. */
export function tally(steps: Step[], logs: Log[], n: number, slot: Slot, end = today()) {
  let complete = 0
  let missed = 0
  let partial = 0
  let scheduled = 0
  for (const h of history(steps, logs, n, end)) {
    const s = h[slot]
    if (!s.due) continue
    scheduled++
    if (s.done === s.due) complete++
    else if (h.day === end) scheduled-- // today is still open
    else if (s.done === 0) missed++
    else partial++
  }
  return { complete, partial, missed, scheduled }
}
