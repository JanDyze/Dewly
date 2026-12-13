import { Link } from 'react-router-dom'
import { useAuth, firstName } from '../lib/auth'
import { useStore } from '../lib/store'
import { longDate, partOfDay, today, whenDay } from '../lib/dates'
import { due, isDone, SLOTS } from '../lib/routine'
import { Icon } from '../components/Icon'
import { Brand } from '../components/Logo'
import { ProductThumb } from '../components/ProductThumb'
import { RoutineBuilder, routineReady } from '../components/RoutineBuilder'
import { SelfieButton } from '../components/SelfieButton'
import { useToast } from '../components/Ui'
import { PhotoView } from '../components/Photo'
import type { Slot } from '../lib/types'

/** Home: today's routine to tick off, today's selfie, then a peek at the shelf. */
export function TodayPage() {
  const { data, toggleStep } = useStore()
  const { session } = useAuth()
  const toast = useToast()
  const now = today()
  const name = firstName(session)
  const part = partOfDay()
  const hour = new Date().getHours()
  const slotOrder: Slot[] = hour >= 15 || hour < 4 ? ['pm', 'am'] : ['am', 'pm']
  const inUse = data.products.filter((p) => !p.stopped_on)
  const ready = routineReady(data)
  const selfie = data.selfies.find((x) => x.day === now)
  const lastSelfie = data.selfies[data.selfies.length - 1]
  const recent = [...inUse].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 4)

  return (
    <div className="page">
      <header className="hello">
        <div>
          <Brand size={22} />
          <h1>{part === 'night' ? 'Good evening' : `Good ${part}`}{name ? `, ${name}` : ''}</h1>
          <p className="muted small">{longDate(now)}</p>
        </div>
        <Link className="icon-btn" to="/settings" aria-label="Settings"><Icon name="gear" /></Link>
      </header>

      <section className="card">
        <div className="card-head">
          <h2>Today’s routine</h2>
          <Link className="link" to="/routine">Edit<Icon name="fwd" size={16} /></Link>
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
                      {product && <ProductThumb product={product} size={34} />}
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
        {!data.steps.some((s) => s.active) && <p className="small muted">No steps yet. Set up your morning and evening routine in Routine.</p>}
      </section>

      {ready.empty && ready.usable.length >= 2 && <RoutineBuilder big />}

      <section className="card">
        <div className="card-head">
          <h2>Progress selfie</h2>
          <Link className="link" to="/progress">{data.selfies.length ? 'All' : 'About'}<Icon name="fwd" size={16} /></Link>
        </div>
        {selfie ? (
          <Link to="/progress" className="row" style={{ gap: 12, textDecoration: 'none', color: 'inherit' }}>
            <PhotoView path={selfie.path} alt="Today’s selfie" style={{ width: 52, height: 64, borderRadius: 12, flex: 'none' }} />
            <span className="grow small"><b>Today’s is in.</b> <span className="muted">Compare it with an earlier one in Progress.</span></span>
          </Link>
        ) : (
          <>
            <p className="small muted" style={{ marginBottom: 10 }}>
              {lastSelfie ? `Last one ${whenDay(lastSelfie.day, now)}. ` : ''}A quick selfie now and then shows how your skin changes.
            </p>
            <SelfieButton label="Take today’s selfie" soft />
          </>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Your shelf</h2>
          <Link className="link" to="/shelf">{inUse.length} product{inUse.length === 1 ? '' : 's'}<Icon name="fwd" size={16} /></Link>
        </div>
        {recent.length ? (
          <div className="shelf-peek">
            {recent.map((p) => (
              <Link key={p.id} to={`/products/${p.id}`} aria-label={p.name}>
                <ProductThumb product={p} size={64} />
              </Link>
            ))}
            <Link to="/products/new" className="peek-add" aria-label="Add a product"><Icon name="camera" size={24} /></Link>
          </div>
        ) : (
          <Link className="btn block" to="/products/new"><Icon name="camera" size={20} />Add your first product</Link>
        )}
      </section>
    </div>
  )
}
