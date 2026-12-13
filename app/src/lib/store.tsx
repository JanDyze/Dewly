// Everything Dewly shows, loaded once per person, and every way to change it: the products you have and your
// routine. In demo mode the same actions change an in-memory copy instead, so the app can be tried without a
// database.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { mock, mockData, mockId } from './mock'
import { readLabel, sampleLabel, type Filled } from './products'
import { BUCKET, supabase } from './supabase'
import { today } from './dates'
import type { AiUsage, Data, Log, Product, Step } from './types'

type Actions = {
  reload: () => Promise<void>
  /** Save a product. A new photo (already shrunk) replaces the old one; null removes it. */
  saveProduct: (p: Partial<Product> & { id?: string }, photo?: Blob | null) => Promise<string>
  deleteProduct: (id: string) => Promise<void>
  /** Read a product's label from one to three photos (already shrunk). */
  fillFromPhotos: (photos: Blob[]) => Promise<Filled>
  saveStep: (s: Partial<Step> & { id?: string }) => Promise<void>
  deleteStep: (id: string) => Promise<void>
  moveStep: (id: string, dir: -1 | 1) => Promise<void>
  toggleStep: (stepId: string, day?: string) => Promise<void>
}

type Store = { data: Data; loading: boolean; error: string | null; aiUsage: AiUsage | null } & Actions

const Ctx = createContext<Store | null>(null)

const EMPTY: Data = { products: [], steps: [], logs: [] }
const PRODUCT_COLUMNS = 'id, name, brand, category, icon, tone, photo_path, size, ingredients, started_on, stopped_on, notes, created_at'

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

async function load(): Promise<Data> {
  // first sign-in: a gentle starter routine
  fail((await supabase.rpc('ensure_defaults')).error)
  const logsSince = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10)
  const [pr, st, lg] = await Promise.all([
    supabase.from('products').select(PRODUCT_COLUMNS).order('created_at'),
    supabase.from('routine_steps').select('id, slot, label, product_id, days, sort, active, created_at').order('sort'),
    supabase.from('routine_logs').select('id, step_id, day, done_at').gte('day', logsSince),
  ])
  for (const r of [pr, st, lg]) fail(r.error)
  return { products: pr.data as Product[], steps: st.data as Step[], logs: lg.data as Log[] }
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

      async saveProduct(p, photo) {
        const old = p.id ? ref.current.products.find((x) => x.id === p.id) : undefined
        if (mock) {
          const id = p.id ?? mockId()
          const photo_path = photo === undefined ? (old?.photo_path ?? null) : photo ? URL.createObjectURL(photo) : null
          patch((d) => {
            const blank: Product = { id, name: '', brand: null, category: 'other', icon: null, tone: null, photo_path: null, size: null, ingredients: null, started_on: null, stopped_on: null, notes: null, created_at: new Date().toISOString() }
            const row: Product = { ...(old ?? blank), ...p, id, photo_path }
            return { ...d, products: old ? d.products.map((x) => (x.id === id ? row : x)) : [...d.products, row] }
          })
          return id
        }
        // the new picture first, so a failed upload leaves the product as it was
        let photo_path = old?.photo_path ?? null
        if (photo) {
          const path = `${uid}/products/${Date.now().toString(36)}.jpg`
          fail((await supabase.storage.from(BUCKET).upload(path, photo, { contentType: 'image/jpeg', upsert: false })).error)
          photo_path = path
        } else if (photo === null) photo_path = null
        const { id, created_at: _c, ...fields } = p
        const row = { ...fields, photo_path }
        const res = id
          ? await supabase.from('products').update(row).eq('id', id).select('id').single()
          : await supabase.from('products').insert(row).select('id').single()
        fail(res.error)
        if (old?.photo_path && old.photo_path !== photo_path) await supabase.storage.from(BUCKET).remove([old.photo_path])
        await reload()
        return (res.data as { id: string }).id
      },

      async deleteProduct(id) {
        const old = ref.current.products.find((x) => x.id === id)
        if (mock) {
          patch((d) => ({ ...d, products: d.products.filter((x) => x.id !== id), steps: d.steps.map((s) => (s.product_id === id ? { ...s, product_id: null } : s)) }))
          return
        }
        fail((await supabase.from('products').delete().eq('id', id)).error)
        if (old?.photo_path) await supabase.storage.from(BUCKET).remove([old.photo_path])
        await reload()
      },

      async fillFromPhotos(photos) {
        if (mock) {
          await new Promise((r) => setTimeout(r, 1400)) // as if it took a moment to read
          setAiUsage((u) => ({ used: (u?.used ?? 0) + 1, limit: 60 }))
          return sampleLabel()
        }
        const { product, usage } = await readLabel(photos)
        if (usage) setAiUsage(usage)
        return product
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

