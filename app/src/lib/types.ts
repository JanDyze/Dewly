// Rows as they come from the `dewly` schema (MigraineTracker/supabase/migrations/20261212000000_dewly_schema.sql).

export type Metric = 'acne' | 'redness' | 'oiliness' | 'dryness' | 'texture' | 'pigmentation'
export type Angle = 'front' | 'left' | 'right' | 'close'
export type Slot = 'am' | 'pm'
export type SkinType = 'dry' | 'oily' | 'combination' | 'normal' | 'sensitive'
export type Effect = 'helping' | 'neutral' | 'unsure' | 'irritating'
export type Category =
  | 'cleanser' | 'toner' | 'serum' | 'moisturizer' | 'sunscreen' | 'treatment'
  | 'exfoliant' | 'mask' | 'oil' | 'eye' | 'lip' | 'other'
export type Tone = 'peach' | 'blush' | 'sage' | 'sand' | 'sky' | 'lilac'

export type Settings = {
  user_id: string
  skin_type: SkinType | null
  focus: Metric[]
  angles: Angle[]
  onboarded_at: string | null
}

export type Checkin = {
  id: string
  day: string // yyyy-mm-dd
  logged_at: string
  overall: number | null // 1–5
  tags: string[]
  note: string | null
  lighting: 'daylight' | 'indoor' | 'mixed' | null
} & Record<Metric, number | null> // 0–4

export type Photo = {
  id: string
  checkin_id: string
  day: string
  angle: Angle
  path: string
  taken_at: string
}

export type Product = {
  id: string
  name: string
  brand: string | null
  category: Category
  icon: string | null
  tone: Tone | null
  ingredients: string | null
  started_on: string | null
  stopped_on: string | null
  effect: Effect | null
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

/** What Claude saw, saved by the dewly-analyze function (MigraineTracker/supabase/functions/dewly-analyze). */
export type AiLook = 'calmer' | 'busier' | 'about the same' | 'visible' | 'faint' | 'not seen' | 'unclear'
export type AiResult = {
  summary: string
  observations: { topic: 'overall' | Metric; look: AiLook; note: string }[]
  your_notes: string
  photo_quality: string
  tips: string[]
}
export type Assessment = {
  id: string
  kind: 'day' | 'compare'
  day: string // the day looked at, or the "after" day
  before_day: string | null
  angle: Angle | null
  model: string
  result: AiResult
  created_at: string
}
export type AiUsage = { used: number; limit: number | null }

export type Data = {
  settings: Settings
  checkins: Checkin[] // newest first
  photos: Photo[] // newest first
  products: Product[]
  steps: Step[]
  logs: Log[]
  assessments: Assessment[] // newest first; kept apart from what the person recorded
}
