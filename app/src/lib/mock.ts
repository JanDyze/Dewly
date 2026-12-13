// Demo mode (?mock): a shelf of made-up products with drawn pictures, a morning and evening routine, two months
// of ticks, and a drawn selfie about once a week whose skin slowly clears. Nothing is saved. ?mock=new starts empty, with only the starter routine.

import { addDays, today } from './dates'
import type { Data, Log, Product, Selfie, Step, Tone } from './types'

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

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** A soft drawn portrait standing in for a selfie; its blemishes, redness, shine and spots follow the levels given. */
export function samplePortrait(o: { acne: number; redness: number; oiliness: number; pigmentation: number; angle: 'front' | 'left' | 'right' | 'close'; seed: number; light?: number }): string {
  const r = rng(o.seed)
  const turn = o.angle === 'left' ? -1 : o.angle === 'right' ? 1 : 0
  const close = o.angle === 'close'
  const cx = 300 + turn * 26
  const wall = o.light ?? 0
  const bg = `hsl(${28 + wall * 6} ${38 + wall * 8}% ${90 - wall * 3}%)`
  const skin = '#e8b796'
  const shade = '#d9a17f'
  const spots: string[] = []
  // breakouts on cheeks, forehead and chin
  const zones = [
    [cx - 78, 430, 46], [cx + 78, 430, 46], [cx, 262, 60], [cx, 545, 30], [cx - 50, 500, 30], [cx + 50, 500, 30],
  ]
  const nAcne = Math.round(o.acne * 3.2)
  for (let i = 0; i < nAcne; i++) {
    const [zx, zy, zr] = zones[Math.floor(r() * zones.length)]
    const x = zx + (r() - 0.5) * zr * 2
    const y = zy + (r() - 0.5) * zr * 1.4
    const s = 4 + r() * 5
    spots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(s + 4).toFixed(1)}" fill="#e58f7e" opacity=".35"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(1)}" fill="#d2705f" opacity=".8"/><circle cx="${(x - s * 0.3).toFixed(1)}" cy="${(y - s * 0.3).toFixed(1)}" r="${(s * 0.3).toFixed(1)}" fill="#f6d2c4" opacity=".7"/>`)
  }
  const nPig = Math.round(o.pigmentation * 2.5)
  for (let i = 0; i < nPig; i++) {
    const x = cx + (r() - 0.5) * 200
    const y = 330 + r() * 160
    spots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3 + r() * 4).toFixed(1)}" fill="#a86a4a" opacity="${(0.25 + o.pigmentation * 0.08).toFixed(2)}"/>`)
  }
  const red = clamp(o.redness * 0.14, 0, 0.6)
  const shine = clamp(o.oiliness * 0.13, 0, 0.55)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="600" height="750">
<defs><radialGradient id="g" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<filter id="b"><feGaussianBlur stdDeviation="14"/></filter></defs>
<rect width="600" height="750" fill="${bg}"/><rect width="600" height="750" fill="url(#g)"/>
<g transform="${close ? `translate(${-cx * 0.9 + 60} -330) scale(1.9)` : ''}">
<path d="M${cx - 150} 750c10-90 70-130 150-140s140 50 150 140Z" fill="#c9a28f"/>
<path d="M${cx - 48} 560h96v90c-20 14-76 14-96 0Z" fill="${shade}"/>
<path d="M${cx - 150} 300c0-120 70-190 150-190s150 70 150 190c-30-40-80-80-150-82-70 2-120 42-150 82Z" fill="#5a3d33"/>
<ellipse cx="${cx}" cy="390" rx="${132 - Math.abs(turn) * 10}" ry="180" fill="${skin}"/>
<path d="M${cx - 135} 330c8-120 70-170 135-170s127 50 135 170c-35-55-75-95-135-100-60 5-100 45-135 100Z" fill="#5a3d33"/>
<ellipse cx="${cx - 78 + turn * 10}" cy="440" rx="44" ry="30" fill="#e6847a" opacity="${red}" filter="url(#b)"/>
<ellipse cx="${cx + 78 + turn * 10}" cy="440" rx="44" ry="30" fill="#e6847a" opacity="${red}" filter="url(#b)"/>
<ellipse cx="${cx + turn * 12}" cy="410" rx="16" ry="34" fill="#fff" opacity="${shine}" filter="url(#b)"/>
<ellipse cx="${cx}" cy="280" rx="70" ry="22" fill="#fff" opacity="${shine * 0.8}" filter="url(#b)"/>
<path d="M${cx - 80 + turn * 14} 368q24-14 46 0M${cx + 34 + turn * 14} 368q24-14 46 0" stroke="#5a3d33" stroke-width="6" fill="none" stroke-linecap="round"/>
<path d="M${cx - 76 + turn * 14} 392q20 10 40 0M${cx + 38 + turn * 14} 392q20 10 40 0" stroke="#5a3d33" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M${cx + turn * 18} 400q-6 40 -14 58q10 6 22 2" stroke="${shade}" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="M${cx - 34 + turn * 14} 505q34 22 68 0q-34 12-68 0Z" fill="#c86f66"/>
${spots.join('')}
</g>
<text x="20" y="730" font-family="sans-serif" font-size="18" fill="#8a6f63" opacity=".7">sample photo</text>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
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

  // a selfie most weeks for three months, the skin calming as the routine settles in
  const selfies: Selfie[] = []
  for (let w = 13; w >= 1; w--) {
    if (w === 9) continue // a week missed
    const day = addDays(now, -w * 7 + Math.floor(r() * 2))
    const t = w / 13
    selfies.push({
      id: mockId(), checkin_id: mockId(), day, taken_at: `${day}T08:10:00`,
      path: samplePortrait({ acne: Math.round(t * 3.4), redness: t * 2.6, oiliness: 1 + t * 1.5, pigmentation: t * 2, angle: 'front', seed: w * 31, light: r() < 0.7 ? 0 : 1 }),
    })
  }

  if (mockMode === 'new')
    return {
      products: [],
      steps: steps.filter((x) => ['Cleanse', 'Moisturize', 'Sunscreen'].includes(x.label)).map((x) => ({ ...x, product_id: null, created_at: `${now}T00:00:00` })),
      logs: [],
      selfies: [],
    }
  return { products, steps, logs, selfies }
}
