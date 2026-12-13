// Products on the shelf: their kinds and icons, and the three AI helpers behind the dewly-analyze Edge Function:
// reading a photo of a label, looking a product up online (with a picture of it), and arranging the shelf into a
// routine. In demo mode made-up answers stand in, and nothing is sent.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { AiUsage, Category, Product, Slot } from './types'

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

/** A product's icon: their own pick, or the one for its kind. */
export const productIcon = (p: { icon: string | null; category: Category }) => p.icon ?? p.category

/** What a photo read fills in. Empty strings: couldn't read it. */
export type Filled = { found: boolean; name: string; brand: string; category: Category; size: string; ingredients: string; notes: string }

/** A JPEG blob as the base64 the function takes. */
async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** Call the function. Throws an Error whose message is ready to show. */
async function ask<T>(body: Record<string, unknown>, busy: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke('dewly-analyze', { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const res = (await error.context.json()) as { error?: string }
        if (res?.error) throw new Error(res.error)
      } catch (e) {
        if (e instanceof Error && e.message) throw e
      }
      throw new Error(busy)
    }
    throw new Error('The AI helper isn’t reachable. Check your connection, or fill it in by hand.')
  }
  return data as T
}

/** Ask Claude to read one to three photos of a product. */
export async function readLabel(photos: Blob[]): Promise<{ product: Filled; usage: AiUsage | null }> {
  const images = await Promise.all(photos.slice(0, 3).map(async (b) => ({ media_type: 'image/jpeg', data: await base64(b) })))
  return ask({ task: 'read', images }, 'Couldn’t read the photo just now. Try again in a moment.')
}

/** What a web search found: the details, where they came from, and a picture if one was asked for. */
export type Found = Filled & { source_url: string; image_url: string }
type Shot = { media_type: string; data: string }

/** Ask Claude to look the product up online. The picture comes back as a JPEG ready to save (or null). */
export async function lookupOnline(k: { name: string; brand: string; size: string }, wantImage: boolean): Promise<{ product: Found; image: Blob | null; usage: AiUsage | null }> {
  const r = await ask<{ product: Found; image: Shot | null; usage: AiUsage | null }>({ task: 'lookup', ...k, image: wantImage }, 'Couldn’t search for it just now. Try again in a moment.')
  return { product: r.product, image: r.image ? unbase64(r.image) : null, usage: r.usage }
}

function unbase64(s: Shot): Blob {
  const bin = atob(s.data)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: s.media_type })
}

/** A routine as Claude (or the demo) proposes it. product_id '' = a step without a product. */
export type ProposedStep = { slot: Slot; label: string; product_id: string; days: number[] }
export type Proposal = { steps: ProposedStep[]; summary: string }

/** Ask Claude to arrange these products into a morning and evening routine. */
export async function buildRoutine(products: Product[]): Promise<{ routine: Proposal; usage: AiUsage | null }> {
  const list = products.slice(0, 40).map((p) => ({ id: p.id, name: p.name, brand: p.brand, category: p.category, notes: p.notes, ingredients: p.ingredients?.slice(0, 300) ?? null }))
  return ask({ task: 'routine', products: list }, 'Couldn’t put a routine together just now. Try again in a moment.')
}

/** Demo mode: a believable reading, so the flow can be tried without sending anything. */
export function sampleLabel(): Filled {
  return {
    found: true,
    name: 'Barrier Repair Gel Cream',
    brand: 'Sample Skin',
    category: 'moisturizer',
    size: '50 ml',
    ingredients: 'Aqua, Glycerin, Niacinamide, Squalane, Ceramide NP, Panthenol, Sodium Hyaluronate, Allantoin, Carbomer, Phenoxyethanol',
    notes: '4% niacinamide · use AM and PM · 12M after opening',
  }
}

/** Demo mode: what a web search might find for the product. */
export function sampleLookup(k: { name: string; brand: string }): Found {
  return {
    found: true,
    name: k.name,
    brand: k.brand || 'Sample Skin',
    category: 'serum',
    size: '30 ml',
    ingredients: 'Aqua, Niacinamide, Pentylene Glycol, Zinc PCA, Tamarindus Indica Seed Gum, Xanthan Gum, Ethoxydiglycol, Phenoxyethanol',
    notes: '10% niacinamide · AM and PM · 12M after opening',
    source_url: 'https://example.com/products/sample',
    image_url: '',
  }
}

const EVERY = [0, 1, 2, 3, 4, 5, 6]
// the usual order on the face: thinnest to thickest, sunscreen last
const CATEGORY_ORDER: Category[] = ['cleanser', 'toner', 'exfoliant', 'treatment', 'serum', 'eye', 'moisturizer', 'oil', 'sunscreen', 'mask', 'lip', 'other']
const LABEL: Record<Category, string> = {
  cleanser: 'Cleanse', toner: 'Tone', serum: 'Serum', moisturizer: 'Moisturize', sunscreen: 'Sunscreen', treatment: 'Treatment',
  exfoliant: 'Exfoliate', mask: 'Mask', oil: 'Face oil', eye: 'Eye cream', lip: 'Lip care', other: 'Step',
}
const text = (p: Product) => `${p.name} ${p.notes ?? ''} ${p.ingredients ?? ''}`.toLowerCase()
const isRetinoid = (p: Product) => /retin|adapalene|tretinoin/.test(text(p))
const isVitaminC = (p: Product) => /vitamin c|ascorbic/.test(text(p))

/** Demo mode: the same rules Claude is given, applied simply. */
export function sampleRoutine(products: Product[]): Proposal {
  const order = (c: Category) => CATEGORY_ORDER.indexOf(c)
  const list = [...products].sort((a, b) => order(a.category) - order(b.category))
  const steps: ProposedStep[] = []
  for (const p of list) {
    const label = isRetinoid(p) ? 'Retinoid' : isVitaminC(p) ? 'Vitamin C' : LABEL[p.category]
    const add = (slot: Slot, days = EVERY) => steps.push({ slot, label, product_id: p.id, days })
    if (p.category === 'sunscreen' || isVitaminC(p)) add('am')
    else if (isRetinoid(p)) add('pm', [1, 4])
    else if (p.category === 'exfoliant') add('pm', [3])
    else if (p.category === 'mask') add('pm', [0])
    else if (p.category === 'lip' || p.category === 'oil') add('pm')
    else {
      add('am')
      add('pm')
    }
  }
  return { steps, summary: 'A simple morning and evening routine from what’s on your shelf.' }
}
