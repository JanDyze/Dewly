import { describe, expect, it } from 'vitest'
import { latestLook, modelName, sampleLook } from './ai'
import type { Assessment, Checkin, Data } from './types'

const look = (o: Partial<Assessment>): Assessment => ({
  id: Math.random().toString(36), kind: 'day', day: '2026-12-01', before_day: null, angle: null, model: 'claude-opus-5-5',
  created_at: '2026-12-01T10:00:00Z', result: { summary: 's', observations: [], your_notes: '', photo_quality: '', tips: [] }, ...o,
})
const checkin = (day: string, acne: number, redness: number): Checkin => ({
  id: day, day, logged_at: `${day}T08:00:00`, overall: 3, tags: [], note: null, lighting: 'daylight',
  acne, redness, oiliness: null, dryness: null, texture: null, pigmentation: null,
})

describe('AI looks', () => {
  it('finds the newest look for exactly that day or comparison', () => {
    const list = [
      look({ id: 'c2', kind: 'compare', day: '2026-12-01', before_day: '2026-11-01', angle: 'left' }),
      look({ id: 'c1', kind: 'compare', day: '2026-12-01', before_day: '2026-11-01', angle: 'front' }),
      look({ id: 'd2', day: '2026-12-01' }),
      look({ id: 'd1', day: '2026-12-01' }),
    ]
    expect(latestLook(list, { kind: 'day', day: '2026-12-01' })?.id).toBe('d2')
    expect(latestLook(list, { kind: 'compare', before: '2026-11-01', day: '2026-12-01', angle: 'front' })?.id).toBe('c1')
    expect(latestLook(list, { kind: 'day', day: '2026-12-02' })).toBeNull()
  })

  it('names models as people read them', () => {
    expect(modelName('claude-opus-5-5')).toBe('Claude Opus 5.5')
    expect(modelName('claude-sonnet-5')).toBe('Claude Sonnet 5')
    expect(modelName('sample')).toBe('Sample')
  })

  it('demo looks follow the recorded levels and say they are samples', () => {
    const data = {
      settings: { user_id: 'mock', skin_type: null, focus: ['acne', 'redness'], angles: ['front'], onboarded_at: null },
      checkins: [checkin('2026-12-01', 1, 2), checkin('2026-11-01', 3, 2)],
      photos: [], products: [], steps: [], logs: [], assessments: [],
    } as Data
    const c = sampleLook(data, { kind: 'compare', before: '2026-11-01', day: '2026-12-01', angle: 'front' })
    expect(c.model).toBe('sample')
    expect(c.result.observations.map((o) => `${o.topic}:${o.look}`)).toEqual(['acne:calmer', 'redness:about the same'])
    const d = sampleLook(data, { kind: 'day', day: '2026-11-01' })
    expect(d.result.observations.map((o) => o.look)).toEqual(['visible', 'faint'])
  })
})
