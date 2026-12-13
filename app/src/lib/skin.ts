// What a check-in records and how two stretches of time compare. Every number here is one the person
// recorded themselves; Dewly never scores skin by itself, and its words say "you recorded", not "your skin is".

import { addDays, addMonths, endOfMonth, monthLabel, monthOnlyLabel, parse, shortDate, startOfMonth, today } from './dates'
import type { Angle, Category, Checkin, Effect, Metric, Photo, SkinType } from './types'

export const METRICS: { key: Metric; label: string; icon: string; less: string; more: string }[] = [
  { key: 'acne', label: 'Breakouts', icon: 'acne', less: 'fewer breakouts', more: 'more breakouts' },
  { key: 'redness', label: 'Redness', icon: 'redness', less: 'calmer', more: 'more redness' },
  { key: 'oiliness', label: 'Oiliness', icon: 'oiliness', less: 'less oily', more: 'oilier' },
  { key: 'dryness', label: 'Dryness', icon: 'dryness', less: 'less dry', more: 'drier' },
  { key: 'texture', label: 'Texture', icon: 'texture', less: 'smoother', more: 'bumpier' },
  { key: 'pigmentation', label: 'Dark spots', icon: 'pigmentation', less: 'spots look lighter', more: 'spots look darker' },
]
export const metric = (k: Metric) => METRICS.find((m) => m.key === k)!

export const LEVELS = ['None', 'Slight', 'Some', 'Marked', 'Strong']
export const OVERALL = ['Rough', 'So-so', 'Okay', 'Good', 'Glowing']

export const ANGLES: { key: Angle; label: string; hint: string }[] = [
  { key: 'front', label: 'Front', hint: 'Face the camera, chin level' },
  { key: 'left', label: 'Left side', hint: 'Turn so your left cheek faces the camera' },
  { key: 'right', label: 'Right side', hint: 'Turn so your right cheek faces the camera' },
  { key: 'close', label: 'Close-up', hint: 'One area you want to watch' },
]
export const angleLabel = (a: Angle) => ANGLES.find((x) => x.key === a)!.label

export const SKIN_TYPES: { key: SkinType; label: string }[] = [
  { key: 'dry', label: 'Dry' },
  { key: 'oily', label: 'Oily' },
  { key: 'combination', label: 'Combination' },
  { key: 'normal', label: 'Balanced' },
  { key: 'sensitive', label: 'Sensitive' },
]

/** Things that sometimes go with a change in skin; a check-in can carry a few. */
export const TAGS: { key: string; label: string; icon: string }[] = [
  { key: 'period', label: 'Cycle', icon: 'cycle' },
  { key: 'sleep', label: 'Poor sleep', icon: 'sleep' },
  { key: 'stress', label: 'Stress', icon: 'stress' },
  { key: 'sun', label: 'Lots of sun', icon: 'sun' },
  { key: 'travel', label: 'Travel', icon: 'travel' },
  { key: 'workout', label: 'Workout', icon: 'workout' },
  { key: 'water', label: 'Drank well', icon: 'water' },
  { key: 'sweets', label: 'Sweets', icon: 'sweets' },
  { key: 'new', label: 'New product', icon: 'sparkle' },
]
export const tag = (k: string) => TAGS.find((t) => t.key === k)

export const CATEGORIES: { key: Category; label: string }[] = [
  { key: 'cleanser', label: 'Cleanser' },
  { key: 'toner', label: 'Toner' },
  { key: 'serum', label: 'Serum' },
  { key: 'moisturizer', label: 'Moisturizer' },
  { key: 'sunscreen', label: 'Sunscreen' },
  { key: 'treatment', label: 'Treatment' },
  { key: 'exfoliant', label: 'Exfoliant' },
  { key: 'mask', label: 'Mask' },
  { key: 'oil', label: 'Face oil' },
  { key: 'eye', label: 'Eye care' },
  { key: 'lip', label: 'Lip care' },
  { key: 'other', label: 'Other' },
]
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.key === c)?.label ?? 'Other'

export const EFFECTS: { key: Effect; label: string; hint: string }[] = [
  { key: 'helping', label: 'Seems to help', hint: 'You’ve noticed good changes' },
  { key: 'neutral', label: 'No change', hint: 'Nothing either way so far' },
  { key: 'unsure', label: 'Too soon', hint: 'Still watching' },
  { key: 'irritating', label: 'Might irritate', hint: 'Stinging, redness or breakouts' },
]
export const effectLabel = (e: Effect) => EFFECTS.find((x) => x.key === e)!.label

/** A product's icon: their own pick, or the one for its kind. */
export const productIcon = (p: { icon: string | null; category: Category }) => p.icon ?? p.category

// ───────────────────────────────────────────────── periods

export type Period = 'day' | 'week' | 'month' | 'year'
export type Range = { from: string; to: string; label: string }

/** The two stretches a comparison sets side by side: `a` before, `b` after, ending on `anchor`. */
export function ranges(period: Period, anchor = today()): { a: Range; b: Range } {
  const now = today()
  switch (period) {
    case 'day': {
      const prev = addDays(anchor, -1)
      return {
        a: { from: prev, to: prev, label: anchor === now ? 'Yesterday' : shortDate(prev) },
        b: { from: anchor, to: anchor, label: anchor === now ? 'Today' : shortDate(anchor) },
      }
    }
    case 'week':
      return {
        a: { from: addDays(anchor, -13), to: addDays(anchor, -7), label: 'Week before' },
        b: { from: addDays(anchor, -6), to: anchor, label: anchor === now ? 'This week' : `Week to ${shortDate(anchor)}` },
      }
    case 'month': {
      const prev = addMonths(anchor, -1)
      const sameYear = parse(prev).getFullYear() === parse(anchor).getFullYear()
      return {
        a: { from: startOfMonth(prev), to: endOfMonth(prev), label: sameYear ? monthOnlyLabel(prev) : monthLabel(prev) },
        b: { from: startOfMonth(anchor), to: endOfMonth(anchor), label: sameYear ? monthOnlyLabel(anchor) : monthLabel(anchor) },
      }
    }
    case 'year': {
      const y = parse(anchor).getFullYear()
      return {
        a: { from: `${y - 1}-01-01`, to: `${y - 1}-12-31`, label: String(y - 1) },
        b: { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) },
      }
    }
  }
}

export const inRange = (day: string, r: Range) => day >= r.from && day <= r.to

/**
 * The photo that stands for a stretch: the latest one from that angle inside it. A single day with no photo
 * borrows the nearest earlier one within a week, so "yesterday" still shows something; `day` says which.
 */
export function photoFor(photos: Photo[], r: Range, angle: Angle, reachBack = 0): Photo | null {
  const from = reachBack ? addDays(r.from, -reachBack) : r.from
  // photos are newest first
  return photos.find((p) => p.angle === angle && p.day >= from && p.day <= r.to) ?? null
}

export type Summary = { count: number; overall: number | null } & Record<Metric, number | null>

/** Averages of what was recorded in a stretch. */
export function summarize(checkins: Checkin[], r: Range): Summary {
  const inside = checkins.filter((c) => inRange(c.day, r))
  const avg = (pick: (c: Checkin) => number | null) => {
    const vals = inside.map(pick).filter((v): v is number => v != null)
    return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null
  }
  const out = { count: inside.length, overall: avg((c) => c.overall) } as Summary
  for (const m of METRICS) out[m.key] = avg((c) => c[m.key])
  return out
}

export type Change = { key: Metric | 'overall'; label: string; icon: string; a: number; b: number; diff: number; words: string; tone: 'better' | 'same' | 'more' }

/**
 * What moved between two stretches, in plain, kind words. Concerns read lower-is-calmer; overall reads
 * higher-is-better. Under a quarter of a step counts as about the same.
 */
export function changes(a: Summary, b: Summary): Change[] {
  const out: Change[] = []
  if (a.overall != null && b.overall != null) {
    const diff = b.overall - a.overall
    out.push({
      key: 'overall', label: 'Overall', icon: 'overall', a: a.overall, b: b.overall, diff,
      words: Math.abs(diff) < 0.25 ? 'about the same' : diff > 0 ? 'feeling better' : 'a rougher stretch',
      tone: Math.abs(diff) < 0.25 ? 'same' : diff > 0 ? 'better' : 'more',
    })
  }
  for (const m of METRICS) {
    const va = a[m.key]
    const vb = b[m.key]
    if (va == null || vb == null) continue
    const diff = vb - va
    out.push({
      key: m.key, label: m.label, icon: m.icon, a: va, b: vb, diff,
      words: Math.abs(diff) < 0.25 ? 'about the same' : diff < 0 ? m.less : m.more,
      tone: Math.abs(diff) < 0.25 ? 'same' : diff < 0 ? 'better' : 'more',
    })
  }
  return out
}

/** A gentle line about a comparison as a whole: never a verdict, and never discouraging. */
export function verdict(list: Change[]): string {
  if (!list.length) return 'Check in on both sides to see how they compare.'
  const better = list.filter((c) => c.tone === 'better').length
  const more = list.filter((c) => c.tone === 'more').length
  if (better && !more) return 'What you recorded looks calmer. Keep going.'
  if (more && !better) return 'A busier stretch. Skin moves in waves; this is part of the journey.'
  if (better && more) return 'Some things settled, some flared. That’s how skin usually moves.'
  return 'Steady. Consistency is what makes the changes visible.'
}

/** How many of the last `n` days have a check-in. */
export function consistency(checkins: Checkin[], n: number, end = today()): number {
  const from = addDays(end, -(n - 1))
  return new Set(checkins.filter((c) => c.day >= from && c.day <= end).map((c) => c.day)).size
}

/** Check-ins in a row up to today (or yesterday, if today isn't done yet). */
export function streak(checkins: Checkin[], end = today()): number {
  const days = new Set(checkins.map((c) => c.day))
  let d = days.has(end) ? end : addDays(end, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

/** A level as words: 0–4 for concerns, 1–5 for overall. Averages round to the nearest step. */
export const levelWord = (v: number | null) => (v == null ? '—' : LEVELS[Math.max(0, Math.min(4, Math.round(v)))])
export const overallWord = (v: number | null) => (v == null ? '—' : OVERALL[Math.max(0, Math.min(4, Math.round(v) - 1))])
