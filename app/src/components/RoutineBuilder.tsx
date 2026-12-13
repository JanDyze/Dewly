import { useState } from 'react'
import { useStore } from '../lib/store'
import { daysLabel, SLOTS } from '../lib/routine'
import type { Proposal } from '../lib/products'
import { Icon } from './Icon'
import { ProductThumb } from './ProductThumb'
import { Sheet, useConfirm, useToast } from './Ui'
import { useAiConsent } from './useAiConsent'

/** The products a routine can be built from: in use, or not opened yet. */
export function routineReady(data: ReturnType<typeof useStore>['data']) {
  const usable = data.products.filter((p) => !p.stopped_on)
  const empty = !data.steps.some((s) => s.product_id)
  return { usable, empty }
}

/**
 * Builds a morning and evening routine from what's on the shelf (Claude arranges it), shows it, and only saves
 * it when they say so. `big` is the card shown when there's no routine yet; otherwise a quiet button.
 */
export function RoutineBuilder({ big = false }: { big?: boolean }) {
  const { data, proposeRoutine, replaceRoutine, aiUsage } = useStore()
  const consent = useAiConsent()
  const confirm = useConfirm()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [plan, setPlan] = useState<Proposal | null>(null)
  const [saving, setSaving] = useState(false)
  const { usable } = routineReady(data)

  async function build() {
    if (!(await consent())) return
    setBusy(true)
    setError(null)
    try {
      setPlan(await proposeRoutine(usable))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t put a routine together just now.')
    } finally {
      setBusy(false)
    }
  }

  async function use() {
    if (!plan) return
    const ticked = data.logs.length > 0 && data.steps.length > 0
    if (data.steps.length && !(await confirm({
      title: 'Replace your routine?',
      body: ticked ? 'Your current steps, and the ticks on them, are replaced by this routine.' : 'Your current steps are replaced by this routine.',
      yes: 'Replace',
    }))) return
    setSaving(true)
    try {
      await replaceRoutine(plan)
      setPlan(null)
      toast('Routine set', 'butterfly')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
    } finally {
      setSaving(false)
    }
  }

  const button = (
    <button className={`btn ${big ? 'block' : 'soft small block'}`} onClick={build} disabled={busy || usable.length === 0}>
      <Icon name="sparkle" size={18} play={busy} />
      {busy ? 'Putting it together…' : big ? 'Build my routine from my shelf' : 'Suggest a routine from my shelf'}
    </button>
  )

  return (
    <>
      {big ? (
        <section className="card build-card">
          <h2>No routine yet?</h2>
          <p className="small muted">Dewly can arrange the {usable.length} products on your shelf into a morning and evening routine, in the usual order. You see it before anything changes.</p>
          {button}
          {error && <p className="small error" role="alert">{error}</p>}
        </section>
      ) : (
        <div style={{ marginTop: 4 }}>
          {button}
          {error && <p className="small error" role="alert">{error}</p>}
        </div>
      )}

      {plan && (
        <Sheet onClose={() => setPlan(null)} label="Suggested routine">
          <h2>Your routine, from your shelf</h2>
          {plan.summary && <p className="small muted">{plan.summary}</p>}
          {SLOTS.map((s) => {
            const list = plan.steps.filter((x) => x.slot === s.key)
            if (!list.length) return null
            return (
              <div key={s.key} style={{ marginTop: 10 }}>
                <p className="row small" style={{ fontWeight: 800, gap: 6 }}><Icon name={s.icon} size={18} />{s.label}</p>
                <div className="routine-list">
                  {list.map((st, i) => {
                    const product = data.products.find((p) => p.id === st.product_id)
                    return (
                      <div key={i} className="step">
                        {product ? <ProductThumb product={product} size={34} /> : <span className="tile tone-sand" style={{ width: 34, height: 34, borderRadius: 12, fontWeight: 800 }}>{i + 1}</span>}
                        <span className="grow">
                          <span className="step-label">{st.label}</span>
                          <span className="step-sub" style={{ display: 'block' }}>{[product?.name, daysLabel(st.days)].filter(Boolean).join(' · ')}</span>
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
          <p className="tiny muted" style={{ marginTop: 10 }}>A starting point, not medical advice. You can change any step afterwards.{aiUsage?.limit != null ? ` ${aiUsage.used} of ${aiUsage.limit} AI fill-ins used this month.` : ''}</p>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn soft grow" onClick={() => setPlan(null)}>Not now</button>
            <button className="btn grow" onClick={use} disabled={saving}>{saving ? 'Saving…' : 'Use this routine'}</button>
          </div>
        </Sheet>
      )}
    </>
  )
}
