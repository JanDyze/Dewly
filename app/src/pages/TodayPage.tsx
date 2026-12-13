import { Link, useNavigate } from 'react-router-dom'
import { useAuth, firstName } from '../lib/auth'
import { useStore } from '../lib/store'
import { clock, partOfDay, today } from '../lib/dates'
import { changes, consistency, METRICS, overallWord, levelWord, photoFor, ranges, streak, summarize } from '../lib/skin'
import { due, isDone, SLOTS } from '../lib/routine'
import { Icon } from '../components/Icon'
import { Brand, Butterfly } from '../components/Logo'
import { Meter, MiniWings } from '../components/Scale'
import { PhotoView } from '../components/Photo'
import { useToast } from '../components/Ui'
import type { Metric, Slot } from '../lib/types'

/** Home: today's check-in first, then how the skin was recorded, the routine, and recent progress. */
export function TodayPage() {
  const { data, toggleStep } = useStore()
  const { session } = useAuth()
  const toast = useToast()
  const go = useNavigate()
  const now = today()
  const name = firstName(session)
  const todays = data.checkins.find((c) => c.day === now)
  const latest = todays ?? data.checkins[0]
  const todaysPhoto = todays ? data.photos.find((p) => p.checkin_id === todays.id && p.angle === 'front') ?? data.photos.find((p) => p.checkin_id === todays.id) : null
  const week = consistency(data.checkins, 7)
  const run = streak(data.checkins)
  const part = partOfDay()

  const focus: Metric[] = data.settings.focus.length ? data.settings.focus.slice(0, 3) : (['acne', 'redness', 'oiliness'] as Metric[])
  const hour = new Date().getHours()
  const slotOrder: Slot[] = hour >= 15 || hour < 4 ? ['pm', 'am'] : ['am', 'pm']

  const { a, b } = ranges('day')
  const before = photoFor(data.photos, a, 'front', 7)
  const after = photoFor(data.photos, b, 'front') ?? null
  const wk = ranges('week')
  const weekChanges = changes(summarize(data.checkins, wk.a), summarize(data.checkins, wk.b)).filter((c) => c.tone !== 'same').slice(0, 3)

  const greeting = part === 'night' ? 'Good evening' : `Good ${part}`

  return (
    <div className="page">
      <header className="hello">
        <div>
          <Brand size={22} />
          <h1>{greeting}{name ? `, ${name}` : ''}</h1>
          <p className="muted small">
            {week >= 5 ? `You checked in ${week} of the last 7 days. Lovely consistency.` : week > 0 ? `${week} check-in${week > 1 ? 's' : ''} this week. Every one helps you see the changes.` : 'A fresh start. One check-in at a time.'}
          </p>
        </div>
        <Link to="/settings" className="icon-btn" aria-label="Settings">
          <Icon name="gear" />
        </Link>
      </header>

      {/* 1–2. today's check-in and photo */}
      {todays ? (
        <section className="checkin-hero done">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            {todaysPhoto && <PhotoView path={todaysPhoto.path} style={{ width: 74, height: 92, borderRadius: 16, flex: 'none' }} />}
            <div className="grow">
              <span className="pill better"><Icon name="check" size={14} play /> Checked in at {clock(todays.logged_at)}</span>
              <h2 style={{ marginTop: 8 }}>{todays.overall ? `Feeling ${overallWord(todays.overall).toLowerCase()}` : 'Today is recorded'}</h2>
              <p className="small muted">{run > 1 ? `${run} days in a row.` : 'See you tomorrow.'} You can add to it any time today.</p>
            </div>
          </div>
          <div className="hero-actions">
            <button className="btn soft small" onClick={() => go('/check-in')}><Icon name="edit" size={18} />Edit today</button>
            {!todaysPhoto && <button className="btn small" onClick={() => go('/check-in?photo=1')}><Icon name="camera" size={18} />Add a photo</button>}
          </div>
        </section>
      ) : (
        <section className="checkin-hero">
          <Butterfly size={64} mode="idle" />
          <p className="small muted" style={{ fontWeight: 700 }}>Today’s check-in</p>
          <h2 style={{ maxWidth: 230, marginTop: 2 }}>How is your skin feeling today?</h2>
          <p className="small muted" style={{ marginTop: 4 }}>A photo and a few taps. Under a minute.</p>
          <div className="hero-actions">
            <button className="btn grow" onClick={() => go('/check-in?photo=1')}><Icon name="camera" size={20} />Take photo</button>
            <button className="btn soft" onClick={() => go('/check-in')} aria-label="Check in without a photo">Skip photo</button>
          </div>
        </section>
      )}

      {/* 3. current condition */}
      {latest && (
        <section className="card">
          <div className="card-head">
            <h2>{todays ? 'Today’s skin' : 'Last recorded'}</h2>
            <span className="recorded"><Icon name="edit" size={13} />Recorded by you{todays ? '' : `, ${latest.day === now ? 'today' : new Date(latest.logged_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`}</span>
          </div>
          <div className="scores">
            <div className="score">
              <MiniWings open={0.35 + ((latest.overall ?? 3) - 1) * 0.16} size={30} />
              <b>{overallWord(latest.overall)}</b>
              <span>Overall</span>
            </div>
            {focus.slice(0, 2).map((k) => {
              const m = METRICS.find((x) => x.key === k)!
              return (
                <div className="score" key={k}>
                  <Icon name={m.icon} size={24} />
                  <b>{levelWord(latest[k])}</b>
                  <Meter value={latest[k]} />
                  <span>{m.label}</span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* 4. routine */}
      <section className="card">
        <div className="card-head">
          <h2>Routine</h2>
          <Link className="link" to="/care">Edit<Icon name="fwd" size={16} /></Link>
        </div>
        {slotOrder.map((slot) => {
          const s = SLOTS.find((x) => x.key === slot)!
          const list = due(data.steps, now, slot)
          if (!list.length) return null
          const done = list.filter((st) => isDone(data.logs, st.id, now)).length
          return (
            <div key={slot} style={{ marginBottom: 10 }}>
              <div className="slot-head">
                <Icon name={s.icon} size={20} play={done === list.length} key={String(done === list.length)} />
                <span className="grow">{s.label}</span>
                <span className="small muted">{done}/{list.length}</span>
                <span className="progress"><i style={{ width: `${(done / list.length) * 100}%` }} /></span>
              </div>
              <div className="routine-list">
                {list.map((st) => {
                  const on = isDone(data.logs, st.id, now)
                  const product = data.products.find((p) => p.id === st.product_id)
                  return (
                    <button
                      key={st.id}
                      className={`step${on ? ' done' : ''}`}
                      aria-pressed={on}
                      onClick={async () => {
                        try {
                          await toggleStep(st.id)
                          if (!on && done + 1 === list.length) toast(`${s.label} routine done`, 'butterfly')
                        } catch (e) {
                          toast(e instanceof Error ? e.message : 'Couldn’t save that')
                        }
                      }}
                    >
                      <span className="box"><Icon name="check" size={16} play={on} key={String(on)} /></span>
                      <span className="grow">
                        <span className="step-label">{st.label}</span>
                        {product && <span className="step-sub" style={{ display: 'block' }}>{product.name}</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        {!data.steps.some((s) => s.active) && <p className="small muted">No steps yet. Add your morning and evening routine in Care.</p>}
      </section>

      {/* 5. recent progress */}
      <section className="card">
        <div className="card-head">
          <h2>Recent progress</h2>
          <Link className="link" to="/compare">Compare<Icon name="fwd" size={16} /></Link>
        </div>
        {before || after ? (
          <div className="pair">
            <PhotoView path={before?.path} tag={before ? (before.day === a.from ? 'Yesterday' : new Date(before.day + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) : 'Yesterday'} />
            <PhotoView path={after?.path} tag="Today" />
          </div>
        ) : (
          <p className="small muted">Photos from a few days will start to show the changes here.</p>
        )}
        {weekChanges.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <p className="small" style={{ fontWeight: 700, marginBottom: 6 }}>This week compared with the week before</p>
            <div className="chips">
              {weekChanges.map((c) => (
                <span key={c.key} className={`pill ${c.tone}`}><Icon name={c.icon} size={14} />{c.label}: {c.words}</span>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
