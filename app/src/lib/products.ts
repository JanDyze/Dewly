// Products on the shelf: their kinds, icons, and filling one in from a photo of its label (the dewly-analyze
// Edge Function asks Claude to read it). In demo mode a made-up reading stands in, and nothing is sent.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { AiUsage, Category } from './types'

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

/** Ask Claude to read one to three photos of a product. Throws an Error whose message is ready to show. */
export async function readLabel(photos: Blob[]): Promise<{ product: Filled; usage: AiUsage | null }> {
  const images = await Promise.all(photos.slice(0, 3).map(async (b) => ({ media_type: 'image/jpeg', data: await base64(b) })))
  const { data, error } = await supabase.functions.invoke('dewly-analyze', { body: { images } })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      try {
        const body = (await error.context.json()) as { error?: string }
        if (body?.error) throw new Error(body.error)
      } catch (e) {
        if (e instanceof Error && e.message) throw e
      }
      throw new Error('Couldn’t read the photo just now. Try again in a moment.')
    }
    throw new Error('Photo fill-in isn’t reachable. Check your connection, or fill it in by hand.')
  }
  return data as { product: Filled; usage: AiUsage | null }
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
