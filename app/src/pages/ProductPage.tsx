import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { mock } from '../lib/mock'
import { shrink, usePhotoUrl } from '../lib/photos'
import { today } from '../lib/dates'
import { CATEGORIES, productIcon, type Filled } from '../lib/products'
import { daysLabel, SLOTS } from '../lib/routine'
import { Icon, IconTile, TONES } from '../components/Icon'
import { TopBar, useConfirm, useToast } from '../components/Ui'
import type { Category, Product, Tone } from '../lib/types'

// Icons a product can wear when it has no photo: the product kinds first, then a few friendly extras.
const PICKABLE = ['cleanser', 'toner', 'serum', 'moisturizer', 'sunscreen', 'treatment', 'exfoliant', 'mask', 'oil', 'eye', 'lip', 'other',
  'water', 'leaf', 'sparkle', 'sun', 'moon', 'heart', 'butterfly', 'mirror']
const CONSENT = 'dewly.aiConsent'
// the fields a photo can fill
const FILLABLE = ['name', 'brand', 'category', 'size', 'ingredients', 'notes'] as const
type Fillable = (typeof FILLABLE)[number]

/** Add or edit a product. A photo of it fills in the details; check them, then save. */
export function ProductPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const { data, aiUsage, saveProduct, deleteProduct, fillFromPhotos } = useStore()
  const go = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const old = data.products.find((p) => p.id === id)
  const [p, setP] = useState<Partial<Product>>(() => old ?? { category: 'other', tone: 'peach', started_on: null })
  // the product's own photo: undefined = unchanged, a Blob = new, null = removed
  const [photo, setPhoto] = useState<Blob | null | undefined>(undefined)
  const [preview, setPreview] = useState<string | null>(null)
  // extra photos (the back, the side) that only help the read; they aren't kept
  const [extra, setExtra] = useState<Blob[]>([])
  const [reading, setReading] = useState(false)
  const [readNote, setReadNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [filled, setFilled] = useState<Set<Fillable>>(new Set())
  const touched = useRef(new Set<Fillable>())
  const [busy, setBusy] = useState(false)
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const back = useRef<HTMLInputElement>(null)
  const savedUrl = usePhotoUrl(photo === undefined ? old?.photo_path : null)
  const shown = photo === undefined ? savedUrl : preview

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  const set = <K extends keyof Product>(k: K, v: Product[K] | null) => {
    if ((FILLABLE as readonly string[]).includes(k)) {
      touched.current.add(k as Fillable)
      setFilled((f) => {
        const n = new Set(f)
        n.delete(k as Fillable)
        return n
      })
    }
    setP((x) => ({ ...x, [k]: v }))
  }

  if (!isNew && !old)
    return (
      <div className="page plain">
        <TopBar title="Product" back={() => go(-1)} />
        <p className="muted">This product isn’t on your shelf any more.</p>
      </div>
    )

  const icon = productIcon({ icon: p.icon ?? null, category: (p.category ?? 'other') as Category })
  const steps = old ? data.steps.filter((s) => s.product_id === old.id) : []
  const hasPhoto = photo === undefined ? !!old?.photo_path : !!photo

  async function read(photos: Blob[]) {
    if (!mock && localStorage.getItem(CONSENT) !== 'yes') {
      const ok = await confirm({
        title: 'Fill in from the photo?',
        body: 'The photo is sent to Claude, an AI by Anthropic, to read the label. Only product photos you take here are sent.',
        yes: 'Read it',
      })
      if (!ok) return
      localStorage.setItem(CONSENT, 'yes')
    }
    setReading(true)
    setReadNote(null)
    try {
      const got: Filled = await fillFromPhotos(photos)
      if (!got.found) {
        setReadNote({ ok: false, text: 'Couldn’t make out a product in that photo. Try closer, with the label facing the camera, or fill it in below.' })
        return
      }
      // fill what they haven't typed themselves
      const next: Partial<Product> = {}
      const changed = new Set<Fillable>()
      for (const k of FILLABLE) {
        if (touched.current.has(k)) continue
        const v = got[k]
        if (k === 'category' ? v !== 'other' || !p.category : !!v) {
          ;(next as Record<string, unknown>)[k] = v
          changed.add(k)
        }
      }
      setP((x) => ({ ...x, ...next }))
      setFilled(changed)
      setReadNote({ ok: true, text: got.ingredients ? 'Filled in from the photo. Check it over, then save.' : 'Filled in from the photo. For the ingredients, add a photo of the back.' })
    } catch (e) {
      setReadNote({ ok: false, text: e instanceof Error ? e.message : 'Couldn’t read the photo just now.' })
    } finally {
      setReading(false)
    }
  }

  async function onMainPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const small = await shrink(file)
      setPhoto(small)
      setPreview(URL.createObjectURL(small))
      setExtra([])
      await read([small])
    } catch {
      toast('Couldn’t open that picture')
    }
  }

  async function onBackPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const small = await shrink(file)
      const more = [...extra, small].slice(-2)
      setExtra(more)
      const main = photo ?? null
      await read(main ? [main, ...more] : more)
    } catch {
      toast('Couldn’t open that picture')
    }
  }

  async function save() {
    setBusy(true)
    try {
      const clean = {
        ...p,
        name: (p.name ?? '').trim(),
        brand: p.brand?.trim() || null,
        size: p.size?.trim() || null,
        ingredients: p.ingredients?.trim() || null,
        notes: p.notes?.trim() || null,
        started_on: p.started_on || null,
        stopped_on: p.stopped_on || null,
      }
      await saveProduct(clean, photo)
      toast(isNew ? 'Added to your shelf' : 'Saved', productIcon({ icon: clean.icon ?? null, category: (clean.category ?? 'other') as Category }))
      if (isNew) go('/shelf', { replace: true })
      else go(-1)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
      setBusy(false)
    }
  }

  const tag = (k: Fillable) => (filled.has(k) ? <span className="filled-tag"><Icon name="sparkle" size={12} />from photo</span> : null)

  return (
    <div className="page plain">
      <TopBar title={isNew ? 'New product' : p.name?.trim() || 'Product'} back={() => go(-1)} />

      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onMainPhoto} />
      <input ref={library} type="file" accept="image/*" hidden onChange={onMainPhoto} />
      <input ref={back} type="file" accept="image/*" capture="environment" hidden onChange={onBackPhoto} />

      <section className={`card product-photo${reading ? ' reading' : ''}`}>
        {shown ? (
          <div className="pp-frame">
            <img src={shown} alt={p.name ? `Photo of ${p.name}` : 'Product photo'} />
            {reading && <div className="pp-scan" aria-hidden="true" />}
          </div>
        ) : (
          <button className="pp-empty" onClick={() => camera.current?.click()} disabled={reading}>
            <Icon name="camera" size={34} />
            <b>Snap the product</b>
            <span className="small muted">Dewly reads the label and fills in the rest.</span>
          </button>
        )}
        <div className="row wrap" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn grow" onClick={() => camera.current?.click()} disabled={reading}>
            <Icon name="camera" size={20} />{hasPhoto ? 'Retake' : 'Take photo'}
          </button>
          <button className="btn soft" onClick={() => library.current?.click()} disabled={reading}><Icon name="image" size={20} />Choose</button>
        </div>
        {hasPhoto && (
          <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
            <button className="btn soft small grow" onClick={() => back.current?.click()} disabled={reading}><Icon name="flip" size={18} />Add the back (ingredients)</button>
            {photo instanceof Blob ? null : (
              <button className="btn soft small" onClick={async () => {
                if (!old?.photo_path) return
                if (await confirm({ title: 'Remove the photo?', body: 'The product stays; it shows its icon instead.', yes: 'Remove' })) setPhoto(null)
              }}>Remove photo</button>
            )}
          </div>
        )}
        {reading && <p className="small reading-note" role="status"><Icon name="sparkle" size={16} play />Reading the label…</p>}
        {readNote && <p className={`small ${readNote.ok ? 'reading-note' : 'error'}`} role={readNote.ok ? 'status' : 'alert'}>{readNote.text}</p>}
        {aiUsage?.limit != null && <p className="tiny muted" style={{ marginTop: 6 }}>{aiUsage.used} of {aiUsage.limit} photo reads used this month.</p>}
      </section>

      <section className="card stack">
        <div className="field">
          <label htmlFor="p-name">Name {tag('name')}</label>
          <input id="p-name" value={p.name ?? ''} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Hydrating serum" />
        </div>
        <div className="field">
          <label htmlFor="p-brand">Brand {tag('brand')}</label>
          <input id="p-brand" value={p.brand ?? ''} onChange={(e) => set('brand', e.target.value)} maxLength={60} />
        </div>
        <div className="field">
          <label htmlFor="p-size">Size {tag('size')}</label>
          <input id="p-size" value={p.size ?? ''} onChange={(e) => set('size', e.target.value)} maxLength={40} placeholder="30 ml" />
        </div>
        <div className="field">
          <span className="label">Kind {tag('category')}</span>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <button key={c.key} className="chip" aria-pressed={p.category === c.key} onClick={() => {
                touched.current.add('category')
                setFilled((f) => { const n = new Set(f); n.delete('category'); return n })
                setP((x) => ({ ...x, category: c.key, icon: x.icon === c.key ? null : x.icon }))
              }}>
                <Icon name={c.key} size={18} />{c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <div className="field grow">
            <label htmlFor="p-start">Opened</label>
            <input id="p-start" type="date" value={p.started_on ?? ''} max={today()} onChange={(e) => set('started_on', e.target.value)} />
          </div>
          <div className="field grow">
            <label htmlFor="p-stop">Finished</label>
            <input id="p-stop" type="date" value={p.stopped_on ?? ''} min={p.started_on ?? undefined} max={today()} onChange={(e) => set('stopped_on', e.target.value)} />
          </div>
        </div>
        {!p.started_on && !p.stopped_on && (
          <button className="btn soft small" onClick={() => set('started_on', today())}>Opened today</button>
        )}
        <div className="field">
          <label htmlFor="p-ing">Ingredients {tag('ingredients')}</label>
          <textarea id="p-ing" value={p.ingredients ?? ''} onChange={(e) => set('ingredients', e.target.value)} placeholder="From the back of the pack" maxLength={4000} />
        </div>
        <div className="field">
          <label htmlFor="p-notes">Notes {tag('notes')}</label>
          <textarea id="p-notes" value={p.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="SPF, when to use it, where you bought it…" maxLength={4000} />
        </div>
      </section>

      {!hasPhoto && (
        <section className="card stack" style={{ alignItems: 'center' }}>
          <p className="small muted" style={{ alignSelf: 'flex-start' }}>Without a photo, it shows as</p>
          <IconTile name={icon} tone={(p.tone ?? 'peach') as Tone} size={72} play key={`${icon}${p.tone}`} />
          <div className="tones" role="group" aria-label="Tint">
            {TONES.map((t) => (
              <button key={t} className={`tone-${t}`} aria-pressed={(p.tone ?? 'peach') === t} aria-label={t} onClick={() => set('tone', t)} />
            ))}
          </div>
          <div className="icon-picker" role="group" aria-label="Icon" style={{ width: '100%' }}>
            {PICKABLE.map((n) => (
              <button key={n} aria-pressed={icon === n} aria-label={n} onClick={() => set('icon', n === p.category ? null : n)}>
                <IconTile name={n} tone={(p.tone ?? 'peach') as Tone} size={44} />
              </button>
            ))}
          </div>
        </section>
      )}

      {steps.length > 0 && (
        <section className="card tight">
          <p className="small" style={{ fontWeight: 700, marginBottom: 6 }}>In your routine</p>
          {steps.map((s) => (
            <p key={s.id} className="row small"><Icon name={SLOTS.find((x) => x.key === s.slot)!.icon} size={18} />{s.label} · {daysLabel(s.days)}</p>
          ))}
        </section>
      )}

      <div className="sticky-foot">
        <button className="btn block" disabled={busy || reading || !p.name?.trim()} onClick={save}>{busy ? 'Saving…' : isNew ? 'Add to shelf' : 'Save'}</button>
      </div>
      {old && (
        <button className="btn danger" onClick={async () => {
          if (!(await confirm({ title: `Remove ${old.name}?`, body: steps.length ? 'Routine steps that use it stay, without a product.' : 'It comes off your shelf.', yes: 'Remove', danger: true }))) return
          await deleteProduct(old.id)
          go('/shelf', { replace: true })
        }}><Icon name="trash" size={18} />Remove from shelf</button>
      )}
    </div>
  )
}
