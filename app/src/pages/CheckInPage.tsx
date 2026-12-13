import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useStore, type NewPhoto } from '../lib/store'
import { longDate, today } from '../lib/dates'
import { ANGLES, METRICS, TAGS } from '../lib/skin'
import { Icon } from '../components/Icon'
import { OverallPicker, Scale } from '../components/Scale'
import { PhotoView } from '../components/Photo'
import { TopBar, useToast } from '../components/Ui'
import type { Angle, Checkin, Metric } from '../lib/types'

type Draft = Omit<Checkin, 'id' | 'logged_at'>

/**
 * The daily check-in, built to take under a minute: photos, how it feels overall, the concerns being
 * watched (the rest tucked away), a few tags and a note. Saving again the same day updates it.
 */
export function CheckInPage() {
  const { day: dayParam } = useParams()
  const [params] = useSearchParams()
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) ? dayParam : today()
  const { data, saveCheckin } = useStore()
  const go = useNavigate()
  const toast = useToast()
  const existing = data.checkins.find((c) => c.day === day)
  const saved = useMemo(() => (existing ? data.photos.filter((p) => p.checkin_id === existing.id) : []), [existing, data.photos])

  const [draft, setDraft] = useState<Draft>(() => ({
    day,
    overall: existing?.overall ?? null,
    acne: existing?.acne ?? null,
    redness: existing?.redness ?? null,
    oiliness: existing?.oiliness ?? null,
    dryness: existing?.dryness ?? null,
    texture: existing?.texture ?? null,
    pigmentation: existing?.pigmentation ?? null,
    tags: existing?.tags ?? [],
    note: existing?.note ?? null,
    lighting: existing?.lighting ?? 'daylight',
  }))
  const [added, setAdded] = useState<(NewPhoto & { url: string })[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const firstInput = useRef<HTMLInputElement>(null)

  // "Take today's photo" opens the camera straight away
  useEffect(() => {
    if (params.get('photo') === '1' && !saved.length) firstInput.current?.click()
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // previews are freed when the page closes (not on every change: a kept preview would go blank)
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const angles: Angle[] = useMemo(() => {
    const want = new Set<Angle>(data.settings.angles.length ? data.settings.angles : ['front'])
    for (const p of saved) want.add(p.angle)
    return ANGLES.map((a) => a.key).filter((k) => want.has(k))
  }, [data.settings.angles, saved])

  const focus = data.settings.focus.length ? data.settings.focus : METRICS.map((m) => m.key)
  const rest = METRICS.filter((m) => !focus.includes(m.key))
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const photoAt = (angle: Angle) => {
    const fresh = added.find((a) => a.angle === angle)
    if (fresh) return { url: fresh.url, fresh: true as const }
    const old = saved.find((p) => p.angle === angle && !removed.includes(p.id))
    return old ? { url: old.path, fresh: false as const, id: old.id } : null
  }

  const pick = (angle: Angle, file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    urls.current.push(url)
    setAdded((list) => [...list.filter((a) => a.angle !== angle), { angle, file, url }])
  }
  const clear = (angle: Angle) => {
    setAdded((list) => list.filter((a) => a.angle !== angle))
    const old = saved.find((p) => p.angle === angle)
    if (old) setRemoved((r) => [...r, old.id])
  }

  const empty = draft.overall == null && METRICS.every((m) => draft[m.key] == null) && !draft.note && !draft.tags.length && !added.length && !angles.some((a) => photoAt(a))

  async function save() {
    setBusy(true)
    try {
      await saveCheckin({ ...draft, note: draft.note?.trim() || null }, added.map(({ angle, file }) => ({ angle, file })), removed)
      toast(existing ? 'Check-in updated' : 'Saved. See you tomorrow', 'butterfly')
      go(dayParam ? `/journal/${day}` : '/', { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
      setBusy(false)
    }
  }

  return (
    <div className="page plain">
      <TopBar title={day === today() ? 'Today’s check-in' : longDate(day)} back={() => go(-1)} />

      <section className="stack">
        <div className="row between">
          <h2>Photos</h2>
          <div className="seg" style={{ padding: 3 }} role="group" aria-label="Lighting">
            {(['daylight', 'indoor', 'mixed'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={draft.lighting === l} onClick={() => set('lighting', l)} style={{ minHeight: 32, padding: '0 10px', fontSize: 13 }}>
                {l === 'daylight' ? 'Daylight' : l === 'indoor' ? 'Indoor' : 'Mixed'}
              </button>
            ))}
          </div>
        </div>
        <div className="shots" style={angles.length === 1 ? { gridTemplateColumns: '1fr 1fr' } : undefined}>
          {angles.map((angle, i) => {
            const ph = photoAt(angle)
            const a = ANGLES.find((x) => x.key === angle)!
            return (
              <label key={angle} className={`shot${ph ? ' has' : ''}`} title={a.hint}>
                <input
                  ref={i === 0 ? firstInput : undefined}
                  type="file"
                  accept="image/*"
                  capture="user"
                  className="sr"
                  onChange={(e) => {
                    pick(angle, e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                {ph ? (
                  <>
                    <PhotoView path={ph.url} tag={a.label} />
                    <button type="button" className="shot-x" aria-label={`Remove ${a.label} photo`} onClick={(e) => { e.preventDefault(); clear(angle) }}>
                      <Icon name="close" size={16} />
                    </button>
                  </>
                ) : (
                  <span className="shot-label">
                    <Icon name="camera" size={26} />
                    {a.label}
                  </span>
                )}
              </label>
            )
          })}
        </div>
        <p className="tip">
          <Icon name="light" size={20} />
          <span>Same spot, same light, same angle each day: near a window, no filter, hair back. It makes the comparisons honest.</span>
        </p>
      </section>

      <section className="card">
        <h2 style={{ marginBottom: 12 }}>Overall, how does it feel?</h2>
        <OverallPicker value={draft.overall} onChange={(v) => set('overall', v)} />
      </section>

      <section className="card">
        <div className="card-head" style={{ marginBottom: 4 }}>
          <h2>What you notice</h2>
          <span className="recorded">Skip any you’re unsure of</span>
        </div>
        {METRICS.filter((m) => focus.includes(m.key)).map((m) => (
          <Scale key={m.key} label={m.label} icon={m.icon} value={draft[m.key]} onChange={(v) => set(m.key as Metric, v)} />
        ))}
        {rest.length > 0 &&
          (more ? (
            rest.map((m) => <Scale key={m.key} label={m.label} icon={m.icon} value={draft[m.key]} onChange={(v) => set(m.key as Metric, v)} />)
          ) : (
            <button type="button" className="link" style={{ marginTop: 8 }} onClick={() => setMore(true)}>
              <Icon name="plus" size={16} /> {rest.map((m) => m.label).join(', ')}
            </button>
          ))}
      </section>

      <section className="card">
        <h2 style={{ marginBottom: 12 }}>Anything going on?</h2>
        <div className="chips">
          {TAGS.map((t) => {
            const on = draft.tags.includes(t.key)
            return (
              <button key={t.key} type="button" className="chip" aria-pressed={on} onClick={() => set('tags', on ? draft.tags.filter((x) => x !== t.key) : [...draft.tags, t.key])}>
                <Icon name={t.icon} size={18} play={on} key={String(on)} />
                {t.label}
              </button>
            )
          })}
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor="note">Note</label>
          <textarea id="note" placeholder="New product, a reaction, how it felt after cleansing…" value={draft.note ?? ''} onChange={(e) => set('note', e.target.value)} maxLength={2000} />
        </div>
      </section>

      <div className="sticky-foot">
        <button className="btn block" onClick={save} disabled={busy || empty}>
          {busy ? 'Saving…' : existing ? 'Save changes' : 'Save check-in'}
        </button>
      </div>
    </div>
  )
}
