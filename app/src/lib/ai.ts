// AI looks, on demand: Claude describes what it sees in a day's photos, or between two days, beside what the
// person recorded. The work happens in the dewly-analyze Edge Function; this file asks it, finds earlier looks,
// and in demo mode makes up a sample look from the recorded levels so the feature can be tried offline.

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { mockId } from './mock'
import type { AiLook, AiResult, AiUsage, Angle, Assessment, Checkin, Data, Metric } from './types'

export type LookRequest = { kind: 'day'; day: string } | { kind: 'compare'; before: string; day: string; angle: Angle }

/** The newest saved look for exactly this day, or these two days and angle. */
export function latestLook(list: Assessment[], req: LookRequest): Assessment | null {
  return (
    list.find((a) =>
      req.kind === 'day'
        ? a.kind === 'day' && a.day === req.day
        : a.kind === 'compare' && a.day === req.day && a.before_day === req.before && a.angle === req.angle,
    ) ?? null
  )
}

/** How a look reads: calmer is good news, busier is worth a glance, the rest are neutral. */
export const LOOK_TONE: Record<AiLook, '' | 'better' | 'more'> = {
  calmer: 'better', busier: 'more', 'about the same': '', visible: 'more', faint: '', 'not seen': 'better', unclear: '',
}

/** The model's name as people read it. */
export function modelName(model: string): string {
  if (model === 'sample') return 'Sample'
  const m = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(model)
  return m ? `Claude ${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}${m[3] ? `.${m[3]}` : ''}` : model
}

/** Ask the function. Throws an Error whose message is ready to show. */
export async function requestLook(req: LookRequest): Promise<{ assessment: Assessment; usage: AiUsage | null }> {
  const { data, error } = await supabase.functions.invoke('dewly-analyze', { body: req })
  if (error) throw new Error(await reason(error))
  return data as { assessment: Assessment; usage: AiUsage | null }
}

async function reason(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { error?: string }
      if (body?.error) return body.error
    } catch {
      // not JSON
    }
    return 'The AI couldn’t look just now. Try again in a moment.'
  }
  return 'The AI look isn’t reachable. Check your connection and try again.'
}

// ---- demo mode ----

const NOTES: Record<Metric, { day: [string, string, string]; calmer: string; busier: string; same: string }> = {
  acne: {
    day: ['No raised spots stand out in this photo.', 'A couple of small raised spots, mostly along the chin.', 'Several raised spots across the cheeks and chin, some with redness around them.'],
    calmer: 'Fewer raised spots on the cheeks and chin than before.', busier: 'More raised spots than before, mostly on the cheeks.', same: 'About as many spots as before.',
  },
  redness: {
    day: ['Even colour across the cheeks and nose.', 'A light flush across the cheeks.', 'Clear redness across the cheeks and around the nose.'],
    calmer: 'The flush across the cheeks looks softer.', busier: 'The cheeks look pinker than before.', same: 'The colour across the cheeks looks much the same.',
  },
  oiliness: {
    day: ['Little shine, even on the forehead and nose.', 'Some shine on the forehead and nose.', 'Clear shine across the forehead, nose and chin.'],
    calmer: 'Less shine through the middle of the face.', busier: 'More shine on the forehead and nose.', same: 'Shine looks about the same.',
  },
  dryness: {
    day: ['Skin looks comfortable, with no flaking.', 'A little dullness around the cheeks.', 'Some flaky patches around the nose and cheeks.'],
    calmer: 'Skin looks more comfortable, with less flaking.', busier: 'A little more flaking than before.', same: 'Dryness looks about the same.',
  },
  texture: {
    day: ['The surface looks smooth.', 'Some small bumps catch the light on the forehead.', 'Uneven texture shows across the cheeks.'],
    calmer: 'The surface looks smoother.', busier: 'More small bumps catch the light.', same: 'Texture looks much the same.',
  },
  pigmentation: {
    day: ['No dark spots stand out.', 'A few light brown marks on the cheeks.', 'Several darker marks across the cheeks.'],
    calmer: 'The darker marks look a little lighter.', busier: 'The darker marks look a little deeper.', same: 'The marks look about the same.',
  },
}

const band = (v: number) => (v <= 0 ? 0 : v <= 2 ? 1 : 2)

/** A made-up look from the recorded levels, for demo mode only. Clearly marked as a sample. */
export function sampleLook(data: Data, req: LookRequest): Assessment {
  const at = (day: string) => data.checkins.find((c) => c.day === day)
  const after = at(req.day)
  const before = req.kind === 'compare' ? at(req.before) : undefined
  const watched = (data.settings.focus.length ? data.settings.focus : (['acne', 'redness', 'oiliness'] as Metric[])).slice(0, 4)
  const level = (c: Checkin | undefined, m: Metric) => c?.[m] ?? null
  const observations: AiResult['observations'] = []
  for (const m of watched) {
    const b = level(after, m)
    if (b == null) continue
    if (req.kind === 'day') {
      observations.push({ topic: m, look: b === 0 ? 'not seen' : b <= 2 ? 'faint' : 'visible', note: NOTES[m].day[band(b)] })
    } else {
      const a = level(before, m)
      if (a == null) continue
      const look: AiLook = b < a ? 'calmer' : b > a ? 'busier' : 'about the same'
      observations.push({ topic: m, look, note: look === 'calmer' ? NOTES[m].calmer : look === 'busier' ? NOTES[m].busier : NOTES[m].same })
    }
  }
  const calmer = observations.filter((o) => o.look === 'calmer').length
  const busier = observations.filter((o) => o.look === 'busier').length
  const summary =
    req.kind === 'day'
      ? (after?.overall ?? 3) >= 4 ? 'Your skin looks settled in these photos, with only small things to note.' : 'A few things show in these photos, mostly in the areas you watch.'
      : calmer > busier ? 'Between these two photos, your skin looks calmer overall.' : busier > calmer ? 'The later photo shows a busier stretch than the earlier one.' : 'The two photos look much alike.'
  const lights = [before?.lighting, after?.lighting].filter(Boolean)
  return {
    id: mockId(),
    kind: req.kind,
    day: req.day,
    before_day: req.kind === 'compare' ? req.before : null,
    angle: req.kind === 'compare' ? req.angle : null,
    model: 'sample',
    created_at: new Date().toISOString(),
    result: {
      summary,
      observations,
      your_notes: 'What shows in the photos sits close to the levels you recorded.',
      photo_quality:
        req.kind === 'compare' && lights.length === 2 && lights[0] !== lights[1]
          ? 'The light differs between these photos, so colour changes may partly be the light.'
          : lights.includes('indoor') ? 'Indoor light warms skin tones, so redness can read a little stronger.' : '',
      tips: ['Taking photos by the same window at the same time of day makes changes easier to see.'],
    },
  }
}
