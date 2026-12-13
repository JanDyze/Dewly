import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { addDays, dateWithYear, today } from '../lib/dates'
import { CATEGORIES, changes, EFFECTS, productIcon, summarize } from '../lib/skin'
import { daysLabel, SLOTS } from '../lib/routine'
import { Icon, IconTile, TONES } from '../components/Icon'
import { TopBar, useConfirm, useToast } from '../components/Ui'
import type { Category, Effect, Product, Tone } from '../lib/types'

// Icons a product can wear: the product kinds first, then a few friendly extras.
const PICKABLE = ['cleanser', 'toner', 'serum', 'moisturizer', 'sunscreen', 'treatment', 'exfoliant', 'mask', 'oil', 'eye', 'lip', 'other',
  'water', 'leaf', 'sparkle', 'sun', 'moon', 'heart', 'butterfly', 'mirror']

/** Add or edit a product, choose its icon and tint, and see what was recorded since it was started. */
export function ProductPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const { data, saveProduct, deleteProduct } = useStore()
  const go = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const old = data.products.find((p) => p.id === id)
  const [p, setP] = useState<Partial<Product>>(() => old ?? { category: 'serum', tone: 'peach', started_on: today() })
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof Product>(k: K, v: Product[K] | null) => setP((x) => ({ ...x, [k]: v }))

  if (!isNew && !old)
    return (
      <div className="page plain">
        <TopBar title="Product" back={() => go(-1)} />
        <p className="muted">This product isn’t on your shelf any more.</p>
      </div>
    )

  const icon = productIcon({ icon: p.icon ?? null, category: (p.category ?? 'other') as Category })
  const steps = old ? data.steps.filter((s) => s.product_id === old.id) : []

  // what was recorded in the four weeks before starting, against the time since (up to eight weeks)
  let since: ReturnType<typeof changes> = []
  let counts = { before: 0, after: 0 }
  if (old?.started_on && old.started_on < today()) {
    const end = old.stopped_on ?? today()
    const before = summarize(data.checkins, { from: addDays(old.started_on, -28), to: addDays(old.started_on, -1), label: '' })
    const after = summarize(data.checkins, { from: old.started_on, to: end < addDays(old.started_on, 56) ? end : addDays(old.started_on, 56), label: '' })
    since = changes(before, after).filter((c) => c.tone !== 'same')
    counts = { before: before.count, after: after.count }
  }

  async function save() {
    setBusy(true)
    try {
      const clean = {
        ...p,
        name: (p.name ?? '').trim(),
        brand: p.brand?.trim() || null,
        ingredients: p.ingredients?.trim() || null,
        notes: p.notes?.trim() || null,
        started_on: p.started_on || null,
        stopped_on: p.stopped_on || null,
      }
      await saveProduct(clean)
      toast(isNew ? 'Added to your shelf' : 'Saved', productIcon({ icon: clean.icon ?? null, category: (clean.category ?? 'other') as Category }))
      go('/care?tab=shelf', { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
      setBusy(false)
    }
  }

  return (
    <div className="page plain">
      <TopBar title={isNew ? 'New product' : 'Product'} back={() => go(-1)} />

      <section className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
        <IconTile name={icon} tone={(p.tone ?? 'peach') as Tone} size={84} play key={`${icon}${p.tone}`} />
        <div>
          <h2>{p.name?.trim() || 'Your product'}</h2>
          {p.brand && <p className="small muted">{p.brand}</p>}
        </div>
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

      {old && since.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2>Since you started</h2>
            <span className="recorded">{counts.before} vs {counts.after} check-ins</span>
          </div>
          <div className="chips">
            {since.map((c) => <span key={c.key} className={`pill ${c.tone}`}><Icon name={c.icon} size={14} />{c.label}: {c.words}</span>)}
          </div>
          <p className="tiny muted" style={{ marginTop: 10 }}>
            The four weeks before {dateWithYear(old.started_on!)} against the weeks after, from what you recorded. Seen together, not proof the product caused it: other products, seasons and your cycle all play a part.
          </p>
        </section>
      )}

      <section className="card stack">
        <div className="field">
          <label htmlFor="p-name">Name</label>
          <input id="p-name" value={p.name ?? ''} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Hydrating serum" />
        </div>
        <div className="field">
          <label htmlFor="p-brand">Brand</label>
          <input id="p-brand" value={p.brand ?? ''} onChange={(e) => set('brand', e.target.value)} maxLength={60} />
        </div>
        <div className="field">
          <span className="label">Kind</span>
          <div className="chips">
            {CATEGORIES.map((c) => (
              <button key={c.key} className="chip" aria-pressed={p.category === c.key} onClick={() => setP((x) => ({ ...x, category: c.key, icon: x.icon === c.key ? null : x.icon }))}>
                <Icon name={c.key} size={18} />{c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <div className="field grow">
            <label htmlFor="p-start">Started</label>
            <input id="p-start" type="date" value={p.started_on ?? ''} max={today()} onChange={(e) => set('started_on', e.target.value)} />
          </div>
          <div className="field grow">
            <label htmlFor="p-stop">Stopped</label>
            <input id="p-stop" type="date" value={p.stopped_on ?? ''} min={p.started_on ?? undefined} max={today()} onChange={(e) => set('stopped_on', e.target.value)} />
          </div>
        </div>
        <div className="field">
          <span className="label">How it seems</span>
          <div className="chips">
            {EFFECTS.map((e) => (
              <button key={e.key} className="chip" title={e.hint} aria-pressed={p.effect === e.key} onClick={() => set('effect', p.effect === e.key ? null : (e.key as Effect))}>{e.label}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="p-ing">Ingredients</label>
          <textarea id="p-ing" value={p.ingredients ?? ''} onChange={(e) => set('ingredients', e.target.value)} placeholder="Paste the list from the box, or just the actives" maxLength={4000} />
        </div>
        <div className="field">
          <label htmlFor="p-notes">Your observations</label>
          <textarea id="p-notes" value={p.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Texture, scent, how your skin felt after…" maxLength={4000} />
        </div>
      </section>

      {steps.length > 0 && (
        <section className="card tight">
          <p className="small" style={{ fontWeight: 700, marginBottom: 6 }}>In your routine</p>
          {steps.map((s) => (
            <p key={s.id} className="row small"><Icon name={SLOTS.find((x) => x.key === s.slot)!.icon} size={18} />{s.label} · {daysLabel(s.days)}</p>
          ))}
        </section>
      )}

      <div className="sticky-foot">
        <button className="btn block" disabled={busy || !p.name?.trim()} onClick={save}>{busy ? 'Saving…' : isNew ? 'Add to shelf' : 'Save'}</button>
      </div>
      {old && (
        <button className="btn danger" onClick={async () => {
          if (!(await confirm({ title: `Remove ${old.name}?`, body: steps.length ? 'Routine steps that use it stay, without a product.' : 'Your check-ins stay as they are.', yes: 'Remove', danger: true }))) return
          await deleteProduct(old.id)
          go('/care?tab=shelf', { replace: true })
        }}><Icon name="trash" size={18} />Remove from shelf</button>
      )}
    </div>
  )
}
