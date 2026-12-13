import { describe, expect, it } from 'vitest'
import { CATEGORIES, categoryLabel, productIcon, sampleLabel } from './products'

describe('products', () => {
  it('uses their own icon, else the kind’s', () => {
    expect(productIcon({ icon: 'leaf', category: 'serum' })).toBe('leaf')
    expect(productIcon({ icon: null, category: 'serum' })).toBe('serum')
  })
  it('names every kind', () => {
    expect(categoryLabel('oil')).toBe('Face oil')
    expect(new Set(CATEGORIES.map((c) => c.key)).size).toBe(12)
  })
  it('the demo read fills a known kind and fits the database', () => {
    const s = sampleLabel()
    expect(CATEGORIES.some((c) => c.key === s.category)).toBe(true)
    expect(s.name.length).toBeLessThanOrEqual(80)
    expect(s.size.length).toBeLessThanOrEqual(40)
  })
})
