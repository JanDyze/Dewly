import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { ANGLES, METRICS, SKIN_TYPES } from '../lib/skin'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { useToast } from '../components/Ui'
import type { Angle, Metric, SkinType } from '../lib/types'

/**
 * First run, in four short steps: hello, skin type, what to watch, and how to take photos that compare well.
 * Everything starts filled in, so Continue is always enough.
 */
export function OnboardingPage({ again = false }: { again?: boolean }) {
  const { data, updateSettings } = useStore()
  const go = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [skin, setSkin] = useState<SkinType | null>(data.settings.skin_type)
  const [focus, setFocus] = useState<Metric[]>(data.settings.focus.length ? data.settings.focus : ['acne', 'redness'])
  const [angles, setAngles] = useState<Angle[]>(data.settings.angles.length ? data.settings.angles : ['front'])
  const [busy, setBusy] = useState(false)

  async function finish(then: string) {
    setBusy(true)
    try {
      await updateSettings({ skin_type: skin, focus, angles, onboarded_at: data.settings.onboarded_at ?? new Date().toISOString() })
      go(then, { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that')
      setBusy(false)
    }
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className="auth" style={{ gap: 20 }}>
      <div className="steps-dots" aria-label={`Step ${step + 1} of 4`}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i === step ? 'on' : ''} />)}
      </div>

      {step === 0 && (
        <div className="auth-hero" style={{ flex: 1, alignContent: 'center' }}>
          <Logo width={190} mode="intro" />
          <p className="motto">Your skin changes. Dewly helps you see the journey.</p>
          <p className="small muted" style={{ maxWidth: 320 }}>
            A photo and a few taps each day. Over weeks, the small changes you can’t see day to day become visible. Consistency matters more than perfect skin.
          </p>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <h1>How would you describe your skin?</h1>
          <p className="muted">It helps you read your own notes later. You can change it any time.</p>
          <div className="chips">
            {SKIN_TYPES.map((t) => (
              <button key={t.key} className="chip" aria-pressed={skin === t.key} onClick={() => setSkin(skin === t.key ? null : t.key)}>{t.label}</button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h1>What would you like to watch?</h1>
          <p className="muted">These come first in each check-in. The rest stay one tap away.</p>
          <div className="list">
            {METRICS.map((m) => {
              const on = focus.includes(m.key)
              return (
                <button key={m.key} className={`step${on ? ' done' : ''}`} aria-pressed={on} onClick={() => setFocus(toggle(focus, m.key))} style={{ background: on ? 'var(--peach-2)' : undefined }}>
                  <Icon name={m.icon} size={26} play={on} key={String(on)} />
                  <span className="grow" style={{ fontWeight: 750 }}>{m.label}</span>
                  <span className="box"><Icon name="check" size={16} /></span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <h1>Photos that compare well</h1>
          <div className="card quiet stack small">
            <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="light" size={22} /><span><b>Same light.</b> Face a window in daytime. Skip filters and beauty modes.</span></p>
            <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="mirror" size={22} /><span><b>Same spot and distance.</b> Arm’s length, chin level, hair back.</span></p>
            <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="clock" size={22} /><span><b>Same time.</b> Mornings before products work well.</span></p>
          </div>
          <span className="label">Which photos each day?</span>
          <div className="chips">
            {ANGLES.map((a) => (
              <button key={a.key} className="chip" aria-pressed={angles.includes(a.key)} disabled={angles.length === 1 && angles.includes(a.key)} onClick={() => setAngles(toggle(angles, a.key))}>{a.label}</button>
            ))}
          </div>
          <p className="tiny muted row" style={{ gap: 6 }}><Icon name="lock" size={14} />Photos stay private to your account.</p>
        </div>
      )}

      <div className="stack" style={{ marginTop: 'auto' }}>
        {step < 3 ? (
          <button className="btn block" onClick={() => setStep(step + 1)}>{step === 0 ? 'Begin' : 'Continue'}</button>
        ) : again ? (
          <button className="btn block" disabled={busy} onClick={() => finish('/settings')}>Save</button>
        ) : (
          <>
            <button className="btn block" disabled={busy} onClick={() => finish('/check-in?photo=1')}><Icon name="camera" size={20} />Take my first photo</button>
            <button className="btn ghost block" disabled={busy} onClick={() => finish('/')}>Later</button>
          </>
        )}
        {step > 0 && <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
      </div>
    </div>
  )
}
