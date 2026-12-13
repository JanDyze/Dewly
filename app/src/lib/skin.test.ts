import { describe, expect, it } from 'vitest'
import { changes, consistency, photoFor, ranges, streak, summarize, verdict } from './skin'
import { due, tally } from './routine'
import type { Checkin, Log, Photo, Step } from './types'

// these run without a browser, so `today()` can't read the URL: pass days explicitly
globalThis.location = { search: '' } as Location

const c = (day: string, o: Partial<Checkin> = {}): Checkin => ({
  id: day, day, logged_at: `${day}T08:00:00`, overall: null, acne: null, redness: null, oiliness: null, dryness: null,
  texture: null, pigmentation: null, tags: [], note: null, lighting: null, ...o,
})

describe('ranges', () => {
  it('sets a week against the week before it', () => {
    const { a, b } = ranges('week', '2026-12-12')
    expect(b).toMatchObject({ from: '2026-12-06', to: '2026-12-12' })
    expect(a).toMatchObject({ from: '2026-11-29', to: '2026-12-05' })
  })
  it('uses calendar months, across a new year', () => {
    const { a, b } = ranges('month', '2026-01-15')
    expect(a).toMatchObject({ from: '2025-12-01', to: '2025-12-31', label: 'December 2025' })
    expect(b).toMatchObject({ from: '2026-01-01', to: '2026-01-31' })
  })
})

describe('changes', () => {
  it('reads lower concerns as calmer and higher overall as better', () => {
    const list = [c('2026-12-01', { acne: 3, overall: 2 }), c('2026-12-02', { acne: 1, overall: 4 })]
    const out = changes(summarize(list, { from: '2026-12-01', to: '2026-12-01', label: '' }), summarize(list, { from: '2026-12-02', to: '2026-12-02', label: '' }))
    expect(out.find((x) => x.key === 'acne')).toMatchObject({ tone: 'better', words: 'fewer breakouts' })
    expect(out.find((x) => x.key === 'overall')).toMatchObject({ tone: 'better' })
    expect(verdict(out)).toMatch(/calmer/)
  })
  it('calls a small move about the same, and never scolds a flare', () => {
    const list = [c('2026-12-01', { redness: 1 }), c('2026-12-02', { redness: 1.2 }), c('2026-12-03', { acne: 1 }), c('2026-12-04', { acne: 3 })]
    const r = (d: string) => ({ from: d, to: d, label: '' })
    expect(changes(summarize(list, r('2026-12-01')), summarize(list, r('2026-12-02')))[0].tone).toBe('same')
    const flare = changes(summarize(list, r('2026-12-03')), summarize(list, r('2026-12-04')))
    expect(verdict(flare)).toMatch(/journey/)
  })
})

describe('photos and consistency', () => {
  const photos: Photo[] = [
    { id: '2', checkin_id: '2', day: '2026-12-09', angle: 'front', path: 'b', taken_at: '' },
    { id: '1', checkin_id: '1', day: '2026-12-05', angle: 'front', path: 'a', taken_at: '' },
  ]
  it('borrows the nearest earlier photo for a missing day, within reach', () => {
    expect(photoFor(photos, { from: '2026-12-11', to: '2026-12-11', label: '' }, 'front', 7)?.id).toBe('2')
    expect(photoFor(photos, { from: '2026-12-11', to: '2026-12-11', label: '' }, 'front')).toBeNull()
  })
  it('counts days checked in and the run up to today', () => {
    const list = [c('2026-12-12'), c('2026-12-11'), c('2026-12-10'), c('2026-12-07')]
    expect(consistency(list, 7, '2026-12-12')).toBe(4)
    expect(streak(list, '2026-12-12')).toBe(3)
    // today not done yet still keeps yesterday's run
    expect(streak(list.slice(1), '2026-12-12')).toBe(2)
  })
})

describe('routine', () => {
  const step = (o: Partial<Step>): Step => ({ id: 's', slot: 'pm', label: 'Retinal', product_id: null, days: [2, 6], sort: 0, active: true, created_at: '2026-12-01T00:00:00', ...o })
  it('is due only on its weekdays, once it exists, and while active', () => {
    expect(due([step({})], '2026-12-08', 'pm')).toHaveLength(1) // a Tuesday
    expect(due([step({})], '2026-12-09', 'pm')).toHaveLength(0)
    expect(due([step({ created_at: '2026-12-10T00:00:00' })], '2026-12-08', 'pm')).toHaveLength(0)
    expect(due([step({ active: false })], '2026-12-08', 'pm')).toHaveLength(0)
  })
  it('never counts today as missed', () => {
    const s = step({ days: [0, 1, 2, 3, 4, 5, 6] })
    const logs: Log[] = [{ id: 'l', step_id: 's', day: '2026-12-10', done_at: '' }]
    expect(tally([s], logs, 3, 'pm', '2026-12-12')).toEqual({ complete: 1, partial: 0, missed: 1, scheduled: 2 })
  })
})
