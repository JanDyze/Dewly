// Demo mode (?mock): a year of made-up check-ins whose skin slowly settles, drawn portraits standing in for
// photos, a shelf and a routine. Nothing is saved. ?mock=new starts as a first-time user.

import { addDays, today } from './dates'
import type { Angle, Checkin, Data, Log, Photo, Product, Step } from './types'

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

/** A soft drawn portrait whose blemishes, redness, shine and spots follow the recorded levels. */
export function samplePortrait(o: { acne: number; redness: number; oiliness: number; pigmentation: number; angle: Angle; seed: number; light?: number }): string {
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

export function mockData(): Data {
  const now = today()
  const r = rng(7)
  const checkins: Checkin[] = []
  const photos: Photo[] = []
  // ~400 days: sparse a year ago, nearly daily for the last four months
  for (let i = 400; i >= 0; i--) {
    const day = addDays(now, -i)
    const chance = i > 120 ? 0.32 : i > 30 ? 0.78 : 0.88
    if (i !== 0 && i !== 1 && r() > chance) continue
    const t = 1 - i / 400 // 0 a year ago → 1 today
    const wave = Math.sin(i / 4.6) * 0.5 // the monthly ups and downs
    const noise = () => (r() - 0.5) * 0.9
    const lvl = (start: number, end: number) => clamp(Math.round(start + (end - start) * t + wave + noise()), 0, 4)
    const acne = lvl(3.2, 1)
    const redness = lvl(2.6, 1)
    const oiliness = lvl(2.4, 1.6)
    const dryness = lvl(0.6, 1.2)
    const texture = lvl(2.6, 1.1)
    const pigmentation = lvl(2.4, 1.4)
    const overall = clamp(Math.round(2 + 2.2 * t - wave * 0.8 + noise()), 1, 5)
    const tags: string[] = []
    if (Math.sin(i / 4.6) > 0.8) tags.push('period')
    if (r() < 0.12) tags.push('sleep')
    if (r() < 0.08) tags.push('stress')
    if (r() < 0.06) tags.push('sun')
    if (r() < 0.1) tags.push('water')
    const id = mockId()
    const notes = [
      'New cleanser feels gentler.',
      'Chin flared up a bit, probably stress.',
      'Skin felt calm after a good sleep.',
      'Tried the clay mask tonight.',
      'Bit of dryness around the nose.',
      null, null, null, null, null, null,
    ]
    // the first check-in of the day happened in the morning
    const hour = 7 + Math.floor(r() * 3)
    checkins.push({
      id, day, logged_at: `${day}T0${hour}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00`,
      overall, acne, redness, oiliness, dryness, texture, pigmentation,
      tags, note: notes[Math.floor(r() * notes.length)], lighting: r() < 0.7 ? 'daylight' : 'indoor',
    })
    if (r() < 0.8 || i < 2) {
      const angles: Angle[] = ['front']
      if (i % 7 === 0 || i < 2) angles.push('left', 'right')
      for (const angle of angles)
        photos.push({
          id: mockId(), checkin_id: id, day, angle, taken_at: `${day}T08:00:00`,
          path: samplePortrait({ acne, redness, oiliness, pigmentation, angle, seed: i * 31 + angle.length, light: r() < 0.7 ? 0 : 1 }),
        })
    }
  }
  checkins.reverse()
  photos.reverse()

  const p = (o: Partial<Product> & Pick<Product, 'name' | 'category'>): Product => ({
    id: mockId(), brand: null, icon: null, tone: null, ingredients: null, started_on: null, stopped_on: null, effect: null, notes: null,
    created_at: `${addDays(now, -200)}T09:00:00`, ...o,
  })
  const products: Product[] = [
    p({ name: 'Cloud Milk Cleanser', brand: 'Hana Lab', category: 'cleanser', tone: 'sky', started_on: addDays(now, -190), effect: 'helping',
        ingredients: 'Water, glycerin, coco-glucoside, oat extract, panthenol', notes: 'Doesn’t leave my skin tight.' }),
    p({ name: 'Bright C 10% Serum', brand: 'Morrow', category: 'serum', tone: 'peach', started_on: addDays(now, -120), effect: 'helping',
        ingredients: 'Water, ascorbic acid (10%), ferulic acid, vitamin E, hyaluronic acid', notes: 'Spots seem a little lighter since month two.' }),
    p({ name: 'Barrier Balm', brand: 'Softwood', category: 'moisturizer', tone: 'sand', started_on: addDays(now, -160), effect: 'neutral',
        ingredients: 'Ceramide NP, cholesterol, squalane, shea butter' }),
    p({ name: 'Daily Veil SPF 50', brand: 'Sunday Field', category: 'sunscreen', tone: 'peach', started_on: addDays(now, -240), effect: 'helping' }),
    p({ name: 'Niacinamide 5%', brand: 'Morrow', category: 'serum', icon: 'leaf', tone: 'sage', started_on: addDays(now, -75), effect: 'unsure',
        ingredients: 'Niacinamide 5%, zinc PCA, panthenol' }),
    p({ name: 'Gentle Retinal 0.05%', brand: 'Nightjar', category: 'treatment', tone: 'lilac', started_on: addDays(now, -45), effect: 'unsure',
        notes: 'Two nights a week to start. Slight flaking around the nose.' }),
    p({ name: 'Glow Peel Pads', brand: 'Juno', category: 'exfoliant', tone: 'blush', started_on: addDays(now, -230), stopped_on: addDays(now, -170),
        effect: 'irritating', notes: 'Stung and left my cheeks red. Stopped.' }),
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
      settings: { user_id: 'mock', skin_type: null, focus: [], angles: ['front'], onboarded_at: null },
      checkins: [], photos: [], products: [],
      steps: steps.filter((x) => ['Cleanse', 'Moisturize', 'Sunscreen'].includes(x.label)).map((x) => ({ ...x, product_id: null, created_at: `${now}T00:00:00` })),
      logs: [],
      assessments: [],
    }

  // today isn't checked in yet, so the home screen invites it
  const todays = checkins.filter((c) => c.day === now).map((c) => c.id)
  return {
    settings: { user_id: 'mock', skin_type: 'combination', focus: ['acne', 'redness', 'pigmentation'], angles: ['front', 'left', 'right'], onboarded_at: `${addDays(now, -400)}T09:00:00` },
    checkins: checkins.filter((c) => c.day !== now),
    photos: photos.filter((ph) => !todays.includes(ph.checkin_id)),
    products, steps, logs,
    assessments: [],
  }
}
