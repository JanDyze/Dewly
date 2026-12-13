// Everything Dewly shows, loaded once per person, and every way to change it. In demo mode the same
// actions change an in-memory copy instead, so the whole app can be tried without a database.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { mock, mockData, mockId } from './mock'
import { shrink } from './photos'
import { BUCKET, supabase } from './supabase'
import { today } from './dates'
import { requestLook, sampleLook, type LookRequest } from './ai'
import type { AiUsage, Angle, Assessment, Checkin, Data, Log, Product, Settings, Step } from './types'

export type CheckinInput = Omit<Checkin, 'id' | 'logged_at'>
export type NewPhoto = { angle: Angle; file: Blob }

type Actions = {
  reload: () => Promise<void>
  saveCheckin: (c: CheckinInput, add: NewPhoto[], removeIds: string[]) => Promise<void>
  deleteCheckin: (id: string) => Promise<void>
  saveProduct: (p: Partial<Product> & { id?: string }) => Promise<string>
  deleteProduct: (id: string) => Promise<void>
  saveStep: (s: Partial<Step> & { id?: string }) => Promise<void>
  deleteStep: (id: string) => Promise<void>
  moveStep: (id: string, dir: -1 | 1) => Promise<void>
  toggleStep: (stepId: string, day?: string) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  /** Ask Claude to look at a day, or two days, and save what it says. */
  lookWithAi: (req: LookRequest) => Promise<Assessment>
  deleteLook: (id: string) => Promise<void>
}

type Store = { data: Data; loading: boolean; error: string | null; aiUsage: AiUsage | null } & Actions

const Ctx = createContext<Store | null>(null)

const EMPTY: Data = {
  settings: { user_id: '', skin_type: null, focus: [], angles: ['front'], onboarded_at: null },
  checkins: [], photos: [], products: [], steps: [], logs: [], assessments: [],
}

const byDayDesc = <T extends { day: string }>(a: T, b: T) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

async function load(): Promise<Data> {
  const { error: e0 } = await supabase.rpc('ensure_defaults')
  fail(e0)
  // a year and a half is plenty for every comparison; older rows stay in the database
  const since = new Date(Date.now() - 800 * 86_400_000).toISOString().slice(0, 10)
  const logsSince = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10)
  const [s, c, ph, pr, st, lg, as] = await Promise.all([
    supabase.from('settings').select('user_id, skin_type, focus, angles, onboarded_at').single(),
    supabase.from('checkins').select('*').gte('day', since).order('day', { ascending: false }),
    supabase.from('photos').select('id, checkin_id, day, angle, path, taken_at').gte('day', since).order('day', { ascending: false }),
    supabase.from('products').select('*').order('created_at'),
    supabase.from('routine_steps').select('id, slot, label, product_id, days, sort, active, created_at').order('sort'),
    supabase.from('routine_logs').select('id, step_id, day, done_at').gte('day', logsSince),
    supabase.from('assessments').select('id, kind, day, before_day, angle, model, result, created_at').order('created_at', { ascending: false }).limit(300),
  ])
  for (const r of [s, c, ph, pr, st, lg]) fail(r.error)
  return {
    settings: s.data as Settings,
    checkins: c.data as Checkin[],
    photos: ph.data as Data['photos'],
    products: pr.data as Product[],
    steps: st.data as Step[],
    logs: lg.data as Log[],
    // AI looks are extra: if their table isn't there yet (migration not applied), the rest still loads
    assessments: as.error ? [] : (as.data as Assessment[]),
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const uid = session?.user.id ?? 'mock'
  const [data, setData] = useState<Data>(() => (mock ? mockData() : EMPTY))
  const [loading, setLoading] = useState(!mock)
  const [error, setError] = useState<string | null>(null)
  const [aiUsage, setAiUsage] = useState<AiUsage | null>(null)
  // the latest data, for actions that read before they write
  const ref = useRef(data)
  useLayoutEffect(() => {
    ref.current = data
  }, [data])

  const reload = useCallback(async () => {
    if (mock) return
    try {
      setData(await load())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const actions = useMemo<Actions>(() => {
    const patch = (f: (d: Data) => Data) => setData((d) => f(d))

    return {
      reload,

      async saveCheckin(input, add, removeIds) {
        const shrunk = await Promise.all(add.map(async (p) => ({ angle: p.angle, file: await shrink(p.file) })))
        if (mock) {
          const old = ref.current.checkins.find((c) => c.day === input.day)
          const id = old?.id ?? mockId()
          const row: Checkin = { ...input, id, logged_at: old?.logged_at ?? new Date().toISOString() }
          patch((d) => {
            const replaced = new Set(shrunk.map((p) => p.angle))
            const photos = d.photos.filter((p) => !removeIds.includes(p.id) && !(p.checkin_id === id && replaced.has(p.angle)))
            const added = shrunk.map((p) => ({ id: mockId(), checkin_id: id, day: input.day, angle: p.angle, path: URL.createObjectURL(p.file), taken_at: new Date().toISOString() }))
            return {
              ...d,
              checkins: [row, ...d.checkins.filter((c) => c.id !== id)].sort(byDayDesc),
              photos: [...added, ...photos].sort(byDayDesc),
            }
          })
          return
        }
        const { data: saved, error } = await supabase
          .from('checkins')
          .upsert({ ...input, user_id: uid }, { onConflict: 'user_id,day' })
          .select('id')
          .single()
        fail(error)
        const checkinId = (saved as { id: string }).id
        // photos being replaced or removed: their files go too
        const replacedAngles = new Set(shrunk.map((p) => p.angle))
        const gone = ref.current.photos.filter((p) => removeIds.includes(p.id) || (p.checkin_id === checkinId && replacedAngles.has(p.angle)))
        if (gone.length) {
          await supabase.storage.from(BUCKET).remove(gone.map((p) => p.path))
          fail((await supabase.from('photos').delete().in('id', gone.map((p) => p.id))).error)
        }
        for (const p of shrunk) {
          const path = `${uid}/${input.day}/${p.angle}-${Date.now().toString(36)}.jpg`
          fail((await supabase.storage.from(BUCKET).upload(path, p.file, { contentType: 'image/jpeg', upsert: false })).error)
          fail((await supabase.from('photos').insert({ checkin_id: checkinId, day: input.day, angle: p.angle, path })).error)
        }
        await reload()
      },

      async deleteCheckin(id) {
        const files = ref.current.photos.filter((p) => p.checkin_id === id)
        if (mock) {
          patch((d) => ({ ...d, checkins: d.checkins.filter((c) => c.id !== id), photos: d.photos.filter((p) => p.checkin_id !== id) }))
          return
        }
        if (files.length) await supabase.storage.from(BUCKET).remove(files.map((p) => p.path))
        fail((await supabase.from('checkins').delete().eq('id', id)).error)
        await reload()
      },

      async saveProduct(p) {
        if (mock) {
          const id = p.id ?? mockId()
          patch((d) => {
            const old = d.products.find((x) => x.id === id)
            const row = { ...(old ?? { brand: null, icon: null, tone: null, ingredients: null, started_on: null, stopped_on: null, effect: null, notes: null, category: 'other', name: '', created_at: new Date().toISOString() }), ...p, id } as Product
            return { ...d, products: old ? d.products.map((x) => (x.id === id ? row : x)) : [...d.products, row] }
          })
          return id
        }
        const { id, created_at: _c, ...fields } = p
        const res = id
          ? await supabase.from('products').update(fields).eq('id', id).select('id').single()
          : await supabase.from('products').insert(fields).select('id').single()
        fail(res.error)
        await reload()
        return (res.data as { id: string }).id
      },

      async deleteProduct(id) {
        if (mock) {
          patch((d) => ({ ...d, products: d.products.filter((x) => x.id !== id), steps: d.steps.map((s) => (s.product_id === id ? { ...s, product_id: null } : s)) }))
          return
        }
        fail((await supabase.from('products').delete().eq('id', id)).error)
        await reload()
      },

      async saveStep(s) {
        if (mock) {
          patch((d) => {
            if (s.id) return { ...d, steps: d.steps.map((x) => (x.id === s.id ? { ...x, ...s } : x)) }
            const sort = Math.max(-1, ...d.steps.filter((x) => x.slot === s.slot).map((x) => x.sort)) + 1
            return { ...d, steps: [...d.steps, { id: mockId(), slot: 'am', label: '', product_id: null, days: [0, 1, 2, 3, 4, 5, 6], active: true, created_at: `${today()}T00:00:00`, ...s, sort } as Step] }
          })
          return
        }
        const { id, created_at: _c, ...fields } = s
        if (id) fail((await supabase.from('routine_steps').update(fields).eq('id', id)).error)
        else {
          const sort = Math.max(-1, ...ref.current.steps.filter((x) => x.slot === s.slot).map((x) => x.sort)) + 1
          fail((await supabase.from('routine_steps').insert({ ...fields, sort })).error)
        }
        await reload()
      },

      async deleteStep(id) {
        if (mock) {
          patch((d) => ({ ...d, steps: d.steps.filter((x) => x.id !== id), logs: d.logs.filter((l) => l.step_id !== id) }))
          return
        }
        fail((await supabase.from('routine_steps').delete().eq('id', id)).error)
        await reload()
      },

      async moveStep(id, dir) {
        const step = ref.current.steps.find((x) => x.id === id)
        if (!step) return
        const list = ref.current.steps.filter((x) => x.slot === step.slot).sort((a, b) => a.sort - b.sort)
        const i = list.findIndex((x) => x.id === id)
        const j = i + dir
        if (j < 0 || j >= list.length) return
        ;[list[i], list[j]] = [list[j], list[i]]
        const order = new Map(list.map((x, k) => [x.id, k]))
        patch((d) => ({ ...d, steps: d.steps.map((x) => (order.has(x.id) ? { ...x, sort: order.get(x.id)! } : x)) }))
        if (mock) return
        await Promise.all(list.map((x, k) => supabase.from('routine_steps').update({ sort: k }).eq('id', x.id)))
      },

      async toggleStep(stepId, day = today()) {
        const existing = ref.current.logs.find((l) => l.step_id === stepId && l.day === day)
        // the tick shows at once; the database catches up
        const temp: Log = { id: mockId(), step_id: stepId, day, done_at: new Date().toISOString() }
        patch((d) => ({ ...d, logs: existing ? d.logs.filter((l) => l !== existing) : [...d.logs, temp] }))
        if (mock) return
        const res = existing
          ? await supabase.from('routine_logs').delete().eq('step_id', stepId).eq('day', day)
          : await supabase.from('routine_logs').upsert({ step_id: stepId, day }, { onConflict: 'step_id,day' }).select('id, step_id, day, done_at').single()
        if (res.error) {
          // put it back the way it was
          patch((d) => ({ ...d, logs: existing ? [...d.logs, existing] : d.logs.filter((l) => l !== temp) }))
          throw new Error(res.error.message)
        }
        if (!existing && res.data) {
          const saved = res.data as unknown as Log
          patch((d) => ({ ...d, logs: d.logs.map((l) => (l === temp ? saved : l)) }))
        }
      },

      async updateSettings(p) {
        patch((d) => ({ ...d, settings: { ...d.settings, ...p } }))
        if (mock) return
        const { user_id: _u, ...fields } = p
        fail((await supabase.from('settings').update(fields).eq('user_id', uid)).error)
      },

      async lookWithAi(req) {
        let made: Assessment
        if (mock) {
          await new Promise((r) => setTimeout(r, 1600)) // as if it took a moment to look
          made = sampleLook(ref.current, req)
          setAiUsage((u) => ({ used: (u?.used ?? 0) + 1, limit: 30 }))
        } else {
          const { assessment, usage } = await requestLook(req)
          made = assessment
          if (usage) setAiUsage(usage)
        }
        patch((d) => ({ ...d, assessments: [made, ...d.assessments] }))
        return made
      },

      async deleteLook(id) {
        patch((d) => ({ ...d, assessments: d.assessments.filter((a) => a.id !== id) }))
        if (mock) return
        fail((await supabase.from('assessments').delete().eq('id', id)).error)
      },
    }
  }, [reload, uid])

  const value = useMemo(() => ({ data, loading, error, aiUsage, ...actions }), [data, loading, error, aiUsage, actions])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
