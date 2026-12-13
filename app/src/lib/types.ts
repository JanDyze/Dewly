// Rows as they come from the `dewly` schema (MigraineTracker/supabase/migrations/20261212000000_dewly_schema.sql
// and 20261215000000_dewly_product_photos.sql). Dewly tracks two things: the products you have, and your routine.

export type Slot = 'am' | 'pm'
export type Category =
  | 'cleanser' | 'toner' | 'serum' | 'moisturizer' | 'sunscreen' | 'treatment'
  | 'exfoliant' | 'mask' | 'oil' | 'eye' | 'lip' | 'other'
export type Tone = 'peach' | 'blush' | 'sage' | 'sand' | 'sky' | 'lilac'

export type Product = {
  id: string
  name: string
  brand: string | null
  category: Category
  icon: string | null
  tone: Tone | null
  photo_path: string | null // <user id>/products/… in the dewly-photos bucket
  size: string | null
  ingredients: string | null
  started_on: string | null // opened
  stopped_on: string | null // finished
  notes: string | null
  created_at: string
}

export type Step = {
  id: string
  slot: Slot
  label: string
  product_id: string | null
  days: number[] // 0 = Sunday
  sort: number
  active: boolean
  created_at: string
}

export type Log = { id: string; step_id: string; day: string; done_at: string }

export type AiUsage = { used: number; limit: number | null }

export type Data = {
  products: Product[]
  steps: Step[]
  logs: Log[]
}
