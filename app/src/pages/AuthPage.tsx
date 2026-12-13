import { useEffect, useState, type FormEvent } from 'react'
import { configured, enabledProviders, supabase } from '../lib/supabase'
import { Logo } from '../components/Logo'

/** Sign in or sign up. Logins are shared with Might and Manna. */
export function AuthPage() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [google, setGoogle] = useState(false)

  useEffect(() => {
    enabledProviders().then((p) => setGoogle(Boolean(p.google)))
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setNote(null)
    setBusy(true)
    const res =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim() }, emailRedirectTo: location.origin } })
    setBusy(false)
    if (res.error) return setError(res.error.message)
    if (mode === 'up' && !res.data.session) setNote('Check your email to confirm, then sign in.')
  }

  return (
    <div className="auth">
      <div className="auth-hero">
        <Logo width={170} mode="intro" />
        <p className="motto">Your skin changes. Dewly helps you see the journey.</p>
      </div>
      {!configured ? (
        <div className="stack">
          <p className="card quiet small">This copy isn’t connected to a database yet (see the README). You can still look around with sample data.</p>
          <a className="btn block" href="/?mock">Look around with sample data</a>
        </div>
      ) : (
        <div className="stack">
          <h1 style={{ fontSize: 24 }}>{mode === 'in' ? 'Welcome back' : 'Start your skin journal'}</h1>
          <p className="small muted" style={{ marginTop: -6 }}>Already use Might or Manna? The same account works here.</p>
          {google && (
            <>
              <button className="btn soft block" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>Continue with Google</button>
              <p className="or">or</p>
            </>
          )}
          <form onSubmit={submit}>
            {mode === 'up' && (
              <div className="field">
                <label htmlFor="name">Your name</label>
                <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            {note && <p className="small" role="status">{note}</p>}
            <button className="btn block" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
          </form>
          <button className="btn ghost" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
          </button>
          <a className="link" style={{ justifyContent: 'center' }} href="/?mock">Or look around with sample data</a>
        </div>
      )}
    </div>
  )
}
