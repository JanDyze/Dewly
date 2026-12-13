import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { mock } from '../lib/mock'
import { applyTheme, getThemePref, type ThemePref } from '../lib/theme'
import { Icon } from '../components/Icon'
import { Logo } from '../components/Logo'

export function SettingsPage() {
  const { session } = useAuth()
  const [theme, setTheme] = useState<ThemePref>(getThemePref())
  const go = useNavigate()

  return (
    <div className="page">
      <div className="topbar">
        <button className="icon-btn" onClick={() => go(-1)} aria-label="Back"><Icon name="back" /></button>
        <h1>Settings</h1>
      </div>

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

      {!mock && (
        <section className="card">
          <button className="setting" onClick={() => supabase.auth.signOut()}>
            <Icon name="out" />
            <span className="grow">Sign out<span className="tiny muted" style={{ display: 'block' }}>{session?.user.email}</span></span>
          </button>
        </section>
      )}

      <section className="card quiet stack small">
        <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="camera" size={20} /><span>Product photos are read by Claude, an AI by Anthropic, only when you take or choose one on a product. Check what it fills in before saving.</span></p>
        <p className="row" style={{ alignItems: 'flex-start' }}><Icon name="lock" size={20} /><span>Your photos are private to your account. One sign-in works across Might, Manna and Dewly.</span></p>
      </section>

      <div className="center" style={{ display: 'grid', placeItems: 'center', gap: 4, marginTop: 8 }}>
        <Logo width={96} mode="idle" />
        <p className="tiny muted">Your skincare, kept simple.</p>
        <p className="tiny muted">Version {__APP_VERSION__}</p>
      </div>
    </div>
  )
}
