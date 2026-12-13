import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { mock } from '../lib/mock'
import { applyTheme, getThemePref, type ThemePref } from '../lib/theme'
import { ANGLES, METRICS, SKIN_TYPES } from '../lib/skin'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'
import { TopBar, useToast } from '../components/Ui'
import type { Angle, Metric } from '../lib/types'

export function SettingsPage() {
  const { data, updateSettings } = useStore()
  const { session } = useAuth()
  const go = useNavigate()
  const toast = useToast()
  const [theme, setTheme] = useState<ThemePref>(getThemePref())
  const s = data.settings
  const save = (patch: Parameters<typeof updateSettings>[0]) => updateSettings(patch).catch((e: Error) => toast(e.message))

  return (
    <div className="page plain">
      <TopBar title="Settings" back={() => go(-1)} />

      <section className="card stack">
        <h2>Your skin</h2>
        <div className="field">
          <span className="label">Skin type</span>
          <div className="chips">
            {SKIN_TYPES.map((t) => (
              <button key={t.key} className="chip" aria-pressed={s.skin_type === t.key} onClick={() => save({ skin_type: s.skin_type === t.key ? null : t.key })}>{t.label}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">What you’re watching (shown first in check-ins)</span>
          <div className="chips">
            {METRICS.map((m) => {
              const on = s.focus.includes(m.key)
              return (
                <button key={m.key} className="chip" aria-pressed={on} onClick={() => save({ focus: on ? s.focus.filter((x) => x !== m.key) : ([...s.focus, m.key] as Metric[]) })}>
                  <Icon name={m.icon} size={18} play={on} key={String(on)} />{m.label}
                </button>
              )
            })}
          </div>
        </div>
        <div className="field">
          <span className="label">Photos each check-in</span>
          <div className="chips">
            {ANGLES.map((a) => {
              const on = s.angles.includes(a.key)
              return (
                <button key={a.key} className="chip" aria-pressed={on} disabled={on && s.angles.length === 1}
                  onClick={() => save({ angles: ANGLES.map((x) => x.key).filter((k) => (k === a.key ? !on : s.angles.includes(k))) as Angle[] })}>
                  {a.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="card stack">
        <h2>Look</h2>
        <div className="seg" role="group" aria-label="Theme">
          {(['system', 'light', 'dark'] as ThemePref[]).map((t) => (
            <button key={t} aria-pressed={theme === t} onClick={() => { applyTheme(t); setTheme(t) }}>
              <Icon name={t === 'light' ? 'sun' : t === 'dark' ? 'moon' : 'palette'} size={18} />
              {t === 'system' ? 'Auto' : t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <button className="setting" onClick={() => go('/welcome')}><Icon name="butterfly" /><span className="grow">Walk through setup again</span><Icon name="fwd" size={18} /></button>
        <button className="setting" onClick={() => go('/care?tab=shelf')}><Icon name="shelf" /><span className="grow">Product shelf</span><Icon name="fwd" size={18} /></button>
        {!mock && (
          <button className="setting" onClick={() => supabase.auth.signOut()}>
            <Icon name="out" />
            <span className="grow">Sign out<span className="tiny muted" style={{ display: 'block' }}>{session?.user.email}</span></span>
          </button>
        )}
      </section>

      <section className="card quiet stack small">
        <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="info" size={20} /><span>Every level in Dewly is one you recorded. Dewly doesn’t score or diagnose your skin and isn’t medical advice. If something worries you, a dermatologist can help.</span></p>
        <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="lock" size={20} /><span>Your photos are private to your account. One sign-in works across Might, Manna and Dewly.</span></p>
      </section>

      <div className="center" style={{ display: 'grid', placeItems: 'center', gap: 4, marginTop: 8 }}>
        <Logo width={96} mode="idle" />
        <p className="tiny muted">Your skin changes. Dewly helps you see the journey.</p>
        <p className="tiny muted">Version {__APP_VERSION__}</p>
      </div>
    </div>
  )
}
