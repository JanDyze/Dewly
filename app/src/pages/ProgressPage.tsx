import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../lib/store'
import { daysBetween, dateWithYear, monthLabel, relativeDay, shortDate, today, whenDay } from '../lib/dates'
import { warm } from '../lib/photos'
import { mock } from '../lib/mock'
import { BeforeAfter } from '../components/BeforeAfter'
import { Icon } from '../components/Icon'
import { PhotoView } from '../components/Photo'
import { SelfieButton } from '../components/SelfieButton'
import { Sheet, useConfirm, useToast } from '../components/Ui'
import type { Selfie } from '../lib/types'

const apart = (a: string, b: string) => {
  const n = Math.abs(daysBetween(a, b))
  if (n < 14) return `${n} day${n === 1 ? '' : 's'} apart`
  if (n < 63) return `${Math.round(n / 7)} weeks apart`
  return `${Math.round(n / 30.4)} months apart`
}

/** Progress selfies: one a day at most, kept privately, and any two compared with a slider. Nothing is scored. */
export function ProgressPage() {
  const { data, deleteSelfie } = useStore()
  const confirm = useConfirm()
  const toast = useToast()
  const now = today()
  const list = data.selfies // oldest first
  const latest = list[list.length - 1]
  const todays = list.find((s) => s.day === now)
  const [pick, setPick] = useState<{ a: string | null; b: string | null }>({ a: null, b: null })
  const [side, setSide] = useState<'a' | 'b'>('a')
  const [open, setOpen] = useState<Selfie | null>(null)

  // by default: the first selfie against the latest
  const a = list.find((s) => s.id === pick.a) ?? list[0]
  const b = list.find((s) => s.id === pick.b) ?? latest
  const [before, after] = a && b && a.day > b.day ? [b, a] : [a, b]

  useEffect(() => {
    if (!mock && list.length) void warm(list.map((s) => s.path))
  }, [list])

  const months = useMemo(() => {
    const m = new Map<string, Selfie[]>()
    for (const s of [...list].reverse()) {
      const k = s.day.slice(0, 7)
      m.set(k, [...(m.get(k) ?? []), s])
    }
    return [...m.entries()]
  }, [list])

  return (
    <div className="page">
      <div className="topbar"><h1>Progress</h1></div>

      <section className="card stack">
        {todays ? (
          <>
            <div className="row" style={{ gap: 12 }}>
              <PhotoView path={todays.path} alt="Today’s selfie" style={{ width: 64, height: 80, borderRadius: 14, flex: 'none' }} />
              <div className="grow">
                <h2>Today’s selfie is in</h2>
                <p className="small muted">Retake it if the light wasn’t right; it replaces this one.</p>
              </div>
            </div>
            <SelfieButton label="Retake" soft />
          </>
        ) : (
          <>
            <h2>{list.length ? 'Take today’s selfie' : 'Track how your skin changes'}</h2>
            <p className="small muted">
              {list.length
                ? `Your last one was ${whenDay(latest.day, now)}.`
                : 'Take a selfie every week or so. Later, slide between any two to see the difference. They stay private to you.'}
            </p>
            <SelfieButton label="Take a selfie" choose />
          </>
        )}
        <p className="tip"><Icon name="light" size={18} />Same spot, same light, no filter, face straight on: it makes the comparison fair.</p>
      </section>

      {before && after && before.id !== after.id && (
        <section className="card stack">
          <div className="card-head">
            <h2>Compare</h2>
            <span className="recorded">{apart(before.day, after.day)}</span>
          </div>
          <BeforeAfter before={before.path} after={after.path} beforeLabel={shortDate(before.day)} afterLabel={shortDate(after.day)} key={`${before.id}${after.id}`} />
          <div className="seg" role="group" aria-label="Which side to change">
            <button aria-pressed={side === 'a'} onClick={() => setSide('a')}>Before · {shortDate(before.day)}</button>
            <button aria-pressed={side === 'b'} onClick={() => setSide('b')}>After · {shortDate(after.day)}</button>
          </div>
          <div className="strip" role="group" aria-label={`Choose the ${side === 'a' ? 'before' : 'after'} photo`}>
            {list.map((s) => (
              <button
                key={s.id}
                data-pick={s.id === before.id ? 'a' : s.id === after.id ? 'b' : undefined}
                aria-label={dateWithYear(s.day)}
                aria-pressed={s.id === (side === 'a' ? before.id : after.id)}
                onClick={() => setPick((p) => (side === 'a' ? { a: s.id, b: p.b ?? after.id } : { a: p.a ?? before.id, b: s.id }))}
              >
                <PhotoView path={s.path} />
                <div className="strip-day">{shortDate(s.day)}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {months.map(([k, items]) => (
        <section key={k} className="stack" style={{ gap: 8 }}>
          <h3 className="month-head">{monthLabel(`${k}-01`)}</h3>
          <div className="thumb-grid">
            {items.map((s) => (
              <button key={s.id} onClick={() => setOpen(s)} aria-label={`Selfie, ${dateWithYear(s.day)}`}>
                <PhotoView path={s.path} tag={shortDate(s.day)} />
              </button>
            ))}
          </div>
        </section>
      ))}

      {open && (
        <Sheet onClose={() => setOpen(null)} label={`Selfie, ${dateWithYear(open.day)}`}>
          <h2>{relativeDay(open.day, now)}</h2>
          <PhotoView path={open.path} alt={`Selfie, ${dateWithYear(open.day)}`} style={{ aspectRatio: '4 / 5', marginTop: 8 }} />
          <div className="row" style={{ marginTop: 12 }}>
            {list.length > 1 && (
              <button className="btn soft grow" onClick={() => {
                setPick({ a: open.id === latest.id ? list[0].id : open.id, b: latest.id })
                setOpen(null)
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}><Icon name="compare" size={18} />Compare with latest</button>
            )}
            <button className="btn danger" onClick={async () => {
              if (!(await confirm({ title: 'Delete this selfie?', body: 'It’s removed for good.', yes: 'Delete', danger: true }))) return
              try {
                await deleteSelfie(open.id)
                setPick({ a: null, b: null })
                setOpen(null)
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Couldn’t delete that')
              }
            }}><Icon name="trash" size={18} />Delete</button>
          </div>
        </Sheet>
      )}
    </div>
  )
}
