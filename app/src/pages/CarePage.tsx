import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { dateWithYear, shortDate, today } from '../lib/dates'
import { daysLabel, history, SLOTS, stepsFor, tally, WEEKDAYS } from '../lib/routine'
import { categoryLabel, effectLabel, productIcon } from '../lib/skin'
import { Icon, IconTile } from '../components/Icon'
import { Sheet, useConfirm, useToast } from '../components/Ui'
import type { Slot, Step } from '../lib/types'

type Tab = 'routine' | 'shelf'

/** Care: the morning and evening routine, and the shelf of products. */
export function CarePage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'routine'
  return (
    <div className="page">
      <div className="topbar"><h1>Care</h1></div>
      <div className="seg" role="group" aria-label="Show">
        <button aria-pressed={tab === 'routine'} onClick={() => setParams({}, { replace: true })}>
          <Icon name="care" size={18} play={tab === 'routine'} key={`r${tab}`} />Routine
        </button>
        <button aria-pressed={tab === 'shelf'} onClick={() => setParams({ tab: 'shelf' }, { replace: true })}>
          <Icon name="shelf" size={18} play={tab === 'shelf'} key={`s${tab}`} />Shelf
        </button>
      </div>
      {tab === 'routine' ? <Routine /> : <Shelf />}
    </div>
  )
}

function Routine() {
  const { data, moveStep } = useStore()
  const [editing, setEditing] = useState<Partial<Step> | null>(null)
  const days = history(data.steps, data.logs, 14)
  const now = today()

  return (
    <>
      {SLOTS.map((s) => {
        const list = stepsFor(data.steps, s.key)
        return (
          <section className="card" key={s.key}>
            <div className="card-head">
              <h2 className="row" style={{ gap: 8 }}><Icon name={s.icon} size={22} />{s.label}</h2>
              <button className="link" onClick={() => setEditing({ slot: s.key })}><Icon name="plus" size={16} />Add step</button>
            </div>
            {list.length === 0 && <p className="small muted">No steps yet.</p>}
            <div className="routine-list">
              {list.map((st, i) => {
                const product = data.products.find((p) => p.id === st.product_id)
                return (
                  <div key={st.id} className="step" style={{ opacity: st.active ? 1 : 0.55 }}>
                    {product ? <IconTile name={productIcon(product)} tone={product.tone} size={36} /> : <span className="tile tone-sand" style={{ width: 36, height: 36, borderRadius: 12, fontWeight: 800 }}>{i + 1}</span>}
                    <button className="grow" style={{ background: 'none', border: 0, textAlign: 'left', padding: 0 }} onClick={() => setEditing(st)}>
                      <span className="step-label">{st.label}</span>
                      <span className="step-sub" style={{ display: 'block' }}>
                        {[product?.name, daysLabel(st.days), st.active ? null : 'paused'].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                    <button className="icon-btn flat" style={{ width: 34, height: 34 }} aria-label={`Move ${st.label} up`} disabled={i === 0} onClick={() => moveStep(st.id, -1)}><Icon name="up" size={18} /></button>
                    <button className="icon-btn flat" style={{ width: 34, height: 34 }} aria-label={`Move ${st.label} down`} disabled={i === list.length - 1} onClick={() => moveStep(st.id, 1)}><Icon name="down" size={18} /></button>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <section className="card">
        <div className="card-head">
          <h2>Last two weeks</h2>
          <span className="recorded">{shortDate(days[0].day)} – today</span>
        </div>
        <div className="dots-grid" role="table" aria-label="Routines completed in the last 14 days">
          <span />
          {days.map((d) => <span key={d.day} className="dl center" style={{ fontSize: 10.5 }}>{WEEKDAYS[new Date(d.day + 'T00:00').getDay()]}</span>)}
          {SLOTS.map((s) => (
            <Row key={s.key} label={s.label} cells={days.map((d) => ({ day: d.day, ...d[s.key] }))} now={now} />
          ))}
        </div>
        <div className="row small muted wrap" style={{ gap: 14, marginTop: 12 }}>
          <span className="row" style={{ gap: 5 }}><i className="dot full" style={{ width: 12, display: 'inline-block' }} />Complete</span>
          <span className="row" style={{ gap: 5 }}><i className="dot part" style={{ width: 12, display: 'inline-block' }} />Partly</span>
          <span className="row" style={{ gap: 5 }}><i className="dot missed" style={{ width: 12, display: 'inline-block' }} />Missed</span>
        </div>
        {SLOTS.map((s) => {
          const t = tally(data.steps, data.logs, 14, s.key)
          return t.scheduled ? (
            <p className="small" key={s.key} style={{ marginTop: 8 }}>
              <b>{s.label}:</b> {t.complete} complete{t.partial ? `, ${t.partial} partly` : ''}{t.missed ? `, ${t.missed} missed` : ''} of {t.scheduled}.
            </p>
          ) : null
        })}
        <p className="tiny muted" style={{ marginTop: 6 }}>Missing a day is normal. What matters is coming back to it.</p>
      </section>

      {editing && <StepSheet step={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

function Row({ label, cells, now }: { label: string; cells: { day: string; due: number; done: number }[]; now: string }) {
  return (
    <>
      <span className="dl">{label}</span>
      {cells.map((c) => {
        const cls = !c.due ? 'none' : c.done === c.due ? 'full' : c.done > 0 ? 'part' : c.day === now ? '' : 'missed'
        return (
          <span
            key={c.day}
            className={`dot ${cls}${c.day === now ? ' today' : ''}`}
            role="cell"
            aria-label={`${dateWithYear(c.day)}: ${!c.due ? 'nothing due' : `${c.done} of ${c.due} steps`}`}
            title={`${shortDate(c.day)}: ${!c.due ? 'nothing due' : `${c.done} of ${c.due}`}`}
          />
        )
      })}
    </>
  )
}

function StepSheet({ step, onClose }: { step: Partial<Step>; onClose: () => void }) {
  const { data, saveStep, deleteStep } = useStore()
  const toast = useToast()
  const confirm = useConfirm()
  const [label, setLabel] = useState(step.label ?? '')
  const [slot, setSlot] = useState<Slot>(step.slot ?? 'am')
  const [productId, setProductId] = useState(step.product_id ?? '')
  const [days, setDays] = useState<number[]>(step.days ?? [0, 1, 2, 3, 4, 5, 6])
  const [active, setActive] = useState(step.active ?? true)
  const [busy, setBusy] = useState(false)
  const inUse = data.products.filter((p) => !p.stopped_on || p.id === step.product_id)

  async function save() {
    setBusy(true)
    try {
      await saveStep({ id: step.id, label: label.trim(), slot, product_id: productId || null, days, active })
      onClose()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
      setBusy(false)
    }
  }

  return (
    <Sheet onClose={onClose} label={step.id ? 'Edit step' : 'New step'}>
      <h2>{step.id ? 'Edit step' : 'New step'}</h2>
      <div className="field">
        <label htmlFor="step-label">Step</label>
        <input id="step-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Cleanse, Serum, Sunscreen…" maxLength={60} />
      </div>
      <div className="seg" role="group" aria-label="When">
        {SLOTS.map((s) => (
          <button key={s.key} aria-pressed={slot === s.key} onClick={() => setSlot(s.key)}><Icon name={s.icon} size={18} />{s.label}</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="step-product">Product</label>
        <select id="step-product" value={productId} onChange={(e) => {
          setProductId(e.target.value)
          const p = data.products.find((x) => x.id === e.target.value)
          if (p && !label.trim()) setLabel(categoryLabel(p.category))
        }}>
          <option value="">None</option>
          {inUse.map((p) => <option key={p.id} value={p.id}>{p.name}{p.brand ? ` (${p.brand})` : ''}</option>)}
        </select>
      </div>
      <div className="field">
        <span className="label">Which days · {daysLabel(days.length ? days : [0])}</span>
        <div className="row" style={{ gap: 6 }}>
          {WEEKDAYS.map((w, i) => {
            const on = days.includes(i)
            return (
              <button key={i} className="chip" aria-pressed={on} aria-label={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]}
                style={{ flex: 1, justifyContent: 'center', padding: 0 }}
                onClick={() => setDays(on ? days.filter((d) => d !== i) : [...days, i].sort())}>{w}</button>
            )
          })}
        </div>
      </div>
      {step.id && (
        <label className="row small" style={{ fontWeight: 700 }}>
          <input type="checkbox" checked={!active} onChange={(e) => setActive(!e.target.checked)} style={{ width: 20, height: 20 }} />
          Pause this step (keeps its history)
        </label>
      )}
      <button className="btn block" disabled={busy || !label.trim() || !days.length} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
      {step.id && (
        <button className="btn danger" onClick={async () => {
          if (!(await confirm({ title: `Delete “${step.label}”?`, body: 'Its ticks on past days go too. Pausing keeps them.', yes: 'Delete', danger: true }))) return
          await deleteStep(step.id!)
          onClose()
        }}><Icon name="trash" size={18} />Delete step</button>
      )}
    </Sheet>
  )
}

function Shelf() {
  const { data } = useStore()
  const using = data.products.filter((p) => !p.stopped_on)
  const stopped = data.products.filter((p) => p.stopped_on)
  return (
    <>
      <Link className="btn block" to="/products/new"><Icon name="plus" size={20} />Add a product</Link>
      {!data.products.length && (
        <div className="empty">
          <Icon name="shelf" size={44} play />
          <p>Save the products you use to see what seems to help and what might irritate.</p>
        </div>
      )}
      {using.length > 0 && <p className="month-head">In use</p>}
      <div className="list">{using.map((p) => <ProductRow key={p.id} id={p.id} />)}</div>
      {stopped.length > 0 && <p className="month-head">Stopped</p>}
      <div className="list">{stopped.map((p) => <ProductRow key={p.id} id={p.id} />)}</div>
    </>
  )
}

function ProductRow({ id }: { id: string }) {
  const { data } = useStore()
  const p = data.products.find((x) => x.id === id)!
  return (
    <Link to={`/products/${p.id}`} className={`product${p.stopped_on ? ' stopped' : ''}`}>
      <IconTile name={productIcon(p)} tone={p.tone} size={48} />
      <div className="grow">
        <div className="product-name">{p.name}</div>
        <div className="product-sub">
          {[p.brand, categoryLabel(p.category), p.started_on ? `since ${shortDate(p.started_on)}` : null].filter(Boolean).join(' · ')}
        </div>
      </div>
      {p.effect && <span className={`pill${p.effect === 'helping' ? ' better' : p.effect === 'irritating' ? ' more' : ''}`}>{effectLabel(p.effect)}</span>}
    </Link>
  )
}
