import { describe, expect, it } from 'vitest'
import { CATEGORIES, categoryLabel, productIcon, sampleLabel, sampleRoutine } from './products'
import type { Product } from './types'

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

describe('sampleRoutine', () => {
  const make = (id: string, name: string, category: Product['category'], notes: string | null = null): Product => ({
    id, name, brand: null, category, icon: null, tone: null, photo_path: null, size: null, ingredients: null, started_on: null, stopped_on: null, notes, created_at: '',
  })
  it('puts sunscreen in the morning, retinoids on two evenings, and cleansing first', () => {
    const r = sampleRoutine([make('s', 'Daily SPF', 'sunscreen'), make('r', 'Gentle Retinal', 'treatment'), make('c', 'Gel Cleanser', 'cleanser')])
    expect(r.steps.filter((x) => x.product_id === 's').map((x) => x.slot)).toEqual(['am'])
    const ret = r.steps.filter((x) => x.product_id === 'r')
    expect(ret.map((x) => x.slot)).toEqual(['pm'])
    expect(ret[0].days.length).toBe(2)
    expect(r.steps.find((x) => x.slot === 'am')!.product_id).toBe('c')
  })
})
