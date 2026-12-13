// Demo mode (?mock): a shelf of made-up products with drawn pictures, a morning and evening routine, and two
// months of ticks. Nothing is saved. ?mock=new starts empty, with only the starter routine.

import { addDays, today } from './dates'
import type { Data, Log, Product, Step, Tone } from './types'

function readMock(): false | 'on' | 'new' {
  if (typeof location === 'undefined') return false // tests
  const p = new URLSearchParams(location.search).get('mock')
  try {
    if (p === 'off') sessionStorage.removeItem('dewly.mock')
    else if (p !== null) sessionStorage.setItem('dewly.mock', p === 'new' ? 'new' : 'on')
    const v = sessionStorage.getItem('dewly.mock')
    return v === 'new' ? 'new' : v ? 'on' : false
  } catch {
    return p === null || p === 'off' ? false : p === 'new' ? 'new' : 'on'
  }
}

export const mockMode = readMock()
export const mock = mockMode !== false

// a small seeded random, so the sample looks the same on every visit
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

let n = 0
export const mockId = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`

const TINTS: Record<Tone, [string, string]> = {
  peach: ['#f6d3c2', '#c9714f'], blush: ['#f3d0cf', '#b9625f'], sage: ['#d6e3cf', '#5b7a57'],
  sand: ['#efe0cc', '#9a7650'], sky: ['#d3e5ec', '#4f7f92'], lilac: ['#e4daee', '#7a5c99'],
}

/** A soft drawing of a bottle, tube, jar or dropper, standing in for a product photo. */
export function sampleProductPhoto(o: { shape: 'bottle' | 'tube' | 'jar' | 'dropper' | 'pump'; tone: Tone; brand: string; name: string }): string {
  const [body, ink] = TINTS[o.tone]
  const label = (y: number) =>
    `<text x="200" y="${y}" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="17" fill="${ink}">${o.brand.toUpperCase()}</text>` +
    `<text x="200" y="${y + 24}" text-anchor="middle" font-family="sans-serif" font-size="14" fill="${ink}" opacity=".85">${o.name.split(' ').slice(0, 2).join(' ')}</text>`
  const shapes = {
    bottle: `<rect x="160" y="70" width="80" height="40" rx="8" fill="${ink}"/><rect x="120" y="105" width="160" height="250" rx="34" fill="${body}"/>${label(215)}`,
    pump: `<path d="M190 40h40v14h-24v26h-16Z" fill="${ink}"/><rect x="170" y="78" width="60" height="34" rx="6" fill="${ink}"/><rect x="125" y="108" width="150" height="250" rx="30" fill="${body}"/>${label(220)}`,
    tube: `<path d="M140 70h120l-14 250h-92Z" fill="${body}"/><rect x="168" y="318" width="64" height="44" rx="8" fill="${ink}"/>${label(170)}`,
    jar: `<rect x="105" y="150" width="190" height="56" rx="14" fill="${ink}"/><rect x="95" y="200" width="210" height="150" rx="30" fill="${body}"/>${label(270)}`,
    dropper: `<ellipse cx="200" cy="62" rx="22" ry="26" fill="${ink}"/><rect x="176" y="82" width="48" height="40" rx="6" fill="${ink}"/><rect x="140" y="118" width="120" height="235" rx="26" fill="${body}"/>${label(230)}`,
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
<rect width="400" height="400" fill="#f7efe7"/><ellipse cx="200" cy="370" rx="130" ry="14" fill="#000" opacity=".06"/>${shapes[o.shape]}</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function mockData(): Data {
  const now = today()
  const r = rng(7)
  const p = (o: Partial<Product> & Pick<Product, 'name' | 'category'>, shape?: Parameters<typeof sampleProductPhoto>[0]['shape']): Product => {
    const base: Product = {
      id: mockId(), brand: null, icon: null, tone: null, photo_path: null, size: null, ingredients: null, started_on: null, stopped_on: null, notes: null,
      created_at: `${addDays(now, -200)}T09:00:00`, ...o,
    }
    if (shape) base.photo_path = sampleProductPhoto({ shape, tone: base.tone ?? 'peach', brand: base.brand ?? '', name: base.name })
    return base
  }
  const products: Product[] = [
    p({ name: 'Cloud Milk Cleanser', brand: 'Hana Lab', category: 'cleanser', tone: 'sky', size: '150 ml', started_on: addDays(now, -40),
        ingredients: 'Water, glycerin, coco-glucoside, oat extract, panthenol', notes: 'Use AM and PM' }, 'pump'),
    p({ name: 'Bright C 10% Serum', brand: 'Morrow', category: 'serum', tone: 'peach', size: '30 ml', started_on: addDays(now, -60),
        ingredients: 'Water, ascorbic acid (10%), ferulic acid, vitamin E, hyaluronic acid', notes: '10% vitamin C · AM · 6M after opening' }, 'dropper'),
    p({ name: 'Barrier Balm', brand: 'Softwood', category: 'moisturizer', tone: 'sand', size: '50 ml', started_on: addDays(now, -25),
        ingredients: 'Ceramide NP, cholesterol, squalane, shea butter' }, 'jar'),
    p({ name: 'Daily Veil SPF 50', brand: 'Sunday Field', category: 'sunscreen', tone: 'peach', size: '50 ml', started_on: addDays(now, -14), notes: 'SPF 50 PA++++' }, 'tube'),
    p({ name: 'Niacinamide 5%', brand: 'Morrow', category: 'serum', icon: 'leaf', tone: 'sage', size: '30 ml', started_on: addDays(now, -75),
        ingredients: 'Niacinamide 5%, zinc PCA, panthenol' }, 'dropper'),
    p({ name: 'Gentle Retinal 0.05%', brand: 'Nightjar', category: 'treatment', tone: 'lilac', size: '15 ml', started_on: addDays(now, -45),
        notes: 'PM only · start twice a week' }, 'bottle'),
    p({ name: 'Lip Sleep Mask', brand: 'Juno', category: 'lip', tone: 'blush', size: '20 g' }),
    p({ name: 'Glow Peel Pads', brand: 'Juno', category: 'exfoliant', tone: 'blush', started_on: addDays(now, -230), stopped_on: addDays(now, -170) }, 'jar'),
  ]
  const [cleanser, vitC, balm, spf, nia, retinal] = products
  const made = `${addDays(now, -200)}T09:00:00`
  const s = (o: Partial<Step> & Pick<Step, 'slot' | 'label' | 'sort'>): Step => ({ id: mockId(), product_id: null, days: [0, 1, 2, 3, 4, 5, 6], active: true, created_at: made, ...o })
  const steps: Step[] = [
    s({ slot: 'am', label: 'Cleanse', product_id: cleanser.id, sort: 0 }),
    s({ slot: 'am', label: 'Vitamin C', product_id: vitC.id, sort: 1 }),
    s({ slot: 'am', label: 'Moisturize', product_id: balm.id, sort: 2 }),
    s({ slot: 'am', label: 'Sunscreen', product_id: spf.id, sort: 3 }),
    s({ slot: 'pm', label: 'Cleanse', product_id: cleanser.id, sort: 0 }),
    s({ slot: 'pm', label: 'Niacinamide', product_id: nia.id, sort: 1, days: [1, 3, 5, 0] }),
    s({ slot: 'pm', label: 'Retinal', product_id: retinal.id, sort: 2, days: [2, 6] }),
    s({ slot: 'pm', label: 'Moisturize', product_id: balm.id, sort: 3 }),
  ]
  const logs: Log[] = []
  for (let i = 60; i >= 1; i--) {
    const day = addDays(now, -i)
    for (const st of steps) {
      const odds = st.slot === 'am' ? 0.86 : 0.74
      if (r() < odds) logs.push({ id: mockId(), step_id: st.id, day, done_at: `${day}T08:00:00` })
    }
  }
  // this morning's routine is half done
  logs.push({ id: mockId(), step_id: steps[0].id, day: now, done_at: `${now}T07:40:00` })
  logs.push({ id: mockId(), step_id: steps[1].id, day: now, done_at: `${now}T07:42:00` })

  if (mockMode === 'new')
    return {
      products: [],
      steps: steps.filter((x) => ['Cleanse', 'Moisturize', 'Sunscreen'].includes(x.label)).map((x) => ({ ...x, product_id: null, created_at: `${now}T00:00:00` })),
      logs: [],
    }
  return { products, steps, logs }
}
