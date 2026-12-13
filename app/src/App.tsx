import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { StoreProvider, useStore } from './lib/store'
import { mock } from './lib/mock'
import { Layout } from './components/Layout'
import { Logo } from './components/Logo'
import { UiProvider } from './components/Ui'
import { AuthPage } from './pages/AuthPage'
import { TodayPage } from './pages/TodayPage'
import { CheckInPage } from './pages/CheckInPage'
import { JournalPage } from './pages/JournalPage'
import { DayPage } from './pages/DayPage'
import { ComparePage } from './pages/ComparePage'
import { CarePage } from './pages/CarePage'
import { ProductPage } from './pages/ProductPage'
import { SettingsPage } from './pages/SettingsPage'
import { OnboardingPage } from './pages/OnboardingPage'

// how long the butterfly's entrance plays before the app shows, and its fade
const INTRO_MS = 2000
const INTRO_FADE_MS = 450

function Gate() {
  const { session, loading } = useAuth()
  if (mock)
    return (
      <>
        <p className="mock-badge" title="Made-up data. Nothing you do here is saved.">
          sample data · <a href="/?mock=off">exit</a>
        </p>
        <StoreProvider key="mock">
          <Ready />
        </StoreProvider>
      </>
    )
  if (loading) return <Splash />
  if (!session) return <AuthPage />
  return (
    // keyed by user so switching accounts never shows the previous person's data
    <StoreProvider key={session.user.id}>
      <Ready />
    </StoreProvider>
  )
}

/** While data is still loading after the intro, the logo rests and breathes. */
function Splash() {
  return (
    <div className="splash" aria-busy="true">
      <Logo width={170} mode="idle" />
    </div>
  )
}

/** The butterfly's entrance, once each time the app opens; it sits over everything, then fades away. */
function Intro() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [stage, setStage] = useState<'on' | 'leaving' | 'gone'>(reduced ? 'gone' : 'on')
  useEffect(() => {
    if (reduced) return
    const a = window.setTimeout(() => setStage('leaving'), INTRO_MS)
    const b = window.setTimeout(() => setStage('gone'), INTRO_MS + INTRO_FADE_MS)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [reduced])
  if (stage === 'gone') return null
  return (
    <div className={`splash splash-intro${stage === 'leaving' ? ' is-leaving' : ''}`} aria-hidden="true">
      <Logo width={170} mode="intro" />
    </div>
  )
}

function Ready() {
  const { loading, error, data } = useStore()
  if (loading) return <Splash />
  if (error)
    return (
      <div className="page plain center" style={{ alignItems: 'center', paddingTop: 80 }}>
        <Logo width={120} />
        <p style={{ fontWeight: 700 }}>Couldn’t load your journal</p>
        <p className="small muted">{error}</p>
        <button className="btn soft" onClick={() => location.reload()}>Try again</button>
      </div>
    )
  if (!data.settings.onboarded_at) return <OnboardingPage />
  return (
    <Routes>
      <Route path="/welcome" element={<OnboardingPage again />} />
      <Route path="/check-in" element={<CheckInPage />} />
      <Route path="/check-in/:day" element={<CheckInPage />} />
      <Route path="/journal/:day" element={<DayPage />} />
      <Route path="/products/:id" element={<ProductPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/care" element={<CarePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <UiProvider>
          <Gate />
          <Intro />
        </UiProvider>
      </BrowserRouter>
    </AuthProvider>
  )
}
