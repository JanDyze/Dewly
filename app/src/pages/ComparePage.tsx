import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { addDays, addMonths, dateWithYear, parse, relativeDay, shortDate, today } from '../lib/dates'
import { ANGLES, changes, photoFor, ranges, summarize, verdict, type Period, type Range } from '../lib/skin'
import { Icon } from '../components/Icon'
import { PhotoView } from '../components/Photo'
import { BeforeAfter } from '../components/BeforeAfter'
import { AiLookCard } from '../components/AiLookCard'
import type { Angle, Photo } from '../lib/types'

type Mode = Period | 'pick'

const MODES: { key: Mode; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'pick', label: 'Pick' },
]

/** Step a period's end back or forward by one period. */
function shift(period: Period, anchor: string, dir: -1 | 1): string {
  if (period === 'day') return addDays(anchor, dir)
  if (period === 'week') return addDays(anchor, 7 * dir)
  if (period === 'month') return addMonths(anchor, dir)
  return `${parse(anchor).getFullYear() + dir}${anchor.slice(4)}`
}

/**
 * Side by side, or one frame with a slider: yesterday and today, this week and the last, month against month,
 * year against year, or any two days picked from the timeline. Underneath, what changed in what was
 * recorded, in kind words.
 */
export function ComparePage() {
  const { data } = useStore()
  const [params, setParams] = useSearchParams()
  const now = today()
  const fromDay = params.get('b')
  const [mode, setMode] = useState<Mode>(fromDay ? 'pick' : 'day')
  const [anchor, setAnchor] = useState(now)
  const have = ANGLES.filter((a) => data.photos.some((p) => p.angle === a.key))
  const [angle, setAngle] = useState<Angle>(have[0]?.key ?? 'front')
  const [view, setView] = useState<'slider' | 'sides'>('slider')
  const strip = useMemo(() => data.photos.filter((p) => p.angle === angle), [data.photos, angle])

  // pick mode: two photos chosen from the timeline (default: the oldest and newest in reach)
  const [picked, setPicked] = useState<{ a: string | null; b: string | null }>(() => ({ a: null, b: fromDay }))
  const [side, setSide] = useState<'a' | 'b'>('a')
  useEffect(() => {
    if (fromDay) setParams({}, { replace: true })
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  let A: Photo | null = null
  let B: Photo | null = null
  let ra: Range
  let rb: Range
  if (mode === 'pick') {
    B = strip.find((p) => p.day === picked.b) ?? strip[0] ?? null
    A = strip.find((p) => p.day === picked.a) ?? strip.find((p) => B && p.day <= addDays(B.day, -30)) ?? strip[strip.length - 1] ?? null
    ra = { from: A?.day ?? now, to: A?.day ?? now, label: A ? relativeDay(A.day) : 'Before' }
    rb = { from: B?.day ?? now, to: B?.day ?? now, label: B ? relativeDay(B.day) : 'After' }
  } else {
    const r = ranges(mode, anchor)
    ra = r.a
    rb = r.b
    A = photoFor(data.photos, ra, angle, mode === 'day' ? 7 : 0)
    B = photoFor(data.photos, rb, angle)
  }
  const sa = summarize(data.checkins, ra)
  const sb = summarize(data.checkins, rb)
  const list = changes(sa, sb)
  // a day with no photo borrows the nearest earlier one; its label then says which day it really is
  const labelA = mode === 'day' && A && A.day !== ra.from ? shortDate(A.day) : ra.label
  const sub = (p: Photo | null, r: Range) => (p ? (mode === 'day' || mode === 'pick' ? dateWithYear(p.day) : `Latest photo: ${shortDate(p.day)}`) : r.from === r.to ? 'No photo that day' : 'No photo in this stretch')

  const canForward = mode !== 'pick' && shift(mode, anchor, 1) <= now
  // the AI compares the two photos on screen, earlier first
  const [early, late] = A && B ? [A.day, B.day].sort() : [null, null]

  return (
    <div className="page">
      <div className="topbar"><h1>Compare</h1></div>
      <div className="seg" role="group" aria-label="Compare by">
        {MODES.map((m) => (
          <button key={m.key} aria-pressed={mode === m.key} onClick={() => { setMode(m.key); setAnchor(now) }}>{m.label}</button>
        ))}
      </div>

      {mode !== 'pick' && (
        <div className="row between">
          <button className="icon-btn" aria-label="Earlier" onClick={() => setAnchor((a) => shift(mode, a, -1))}><Icon name="back" /></button>
          <div className="center">
            <div style={{ fontWeight: 800 }}>{ra.label} <span className="muted">vs</span> {rb.label}</div>
            <div className="tiny muted">{rb.from === rb.to ? dateWithYear(rb.from) : `${shortDate(ra.from)} – ${shortDate(rb.to > now ? now : rb.to)}`}</div>
          </div>
          <button className="icon-btn" aria-label="Later" disabled={!canForward} style={{ opacity: canForward ? 1 : 0.35 }} onClick={() => canForward && setAnchor((a) => shift(mode, a, 1))}><Icon name="fwd" /></button>
        </div>
      )}

      <div className="row between">
        {have.length > 1 ? (
          <div className="chips">
            {have.map((a) => (
              <button key={a.key} className="chip" aria-pressed={angle === a.key} onClick={() => setAngle(a.key)}>{a.label}</button>
            ))}
          </div>
        ) : <span />}
        <div className="seg" role="group" aria-label="View" style={{ padding: 3 }}>
          <button aria-pressed={view === 'slider'} onClick={() => setView('slider')} aria-label="Before and after slider" style={{ minHeight: 34, padding: '0 10px' }}><Icon name="slider" size={20} /></button>
          <button aria-pressed={view === 'sides'} onClick={() => setView('sides')} aria-label="Side by side" style={{ minHeight: 34, padding: '0 10px' }}><Icon name="sides" size={20} /></button>
        </div>
      </div>

      {A && B && view === 'slider' && A.id !== B.id ? (
        <BeforeAfter before={A.path} after={B.path} beforeLabel={labelA} afterLabel={rb.label} />
      ) : (
        <div className="pair">
          <PhotoView path={A?.path} tag={labelA} />
          <PhotoView path={B?.path} tag={rb.label} />
        </div>
      )}
      <div className="row between tiny muted" style={{ marginTop: -10 }}>
        <span>{sub(A, ra)}</span>
        <span>{sub(B, rb)}</span>
      </div>

      {/* the timeline: every photo from this angle; tap to pick */}
      {strip.length > 0 && (
        <section>
          <div className="row between" style={{ marginBottom: 6 }}>
            <h3>Timeline</h3>
            {mode === 'pick' && (
              <div className="seg" style={{ padding: 3 }} role="group" aria-label="Choosing">
                <button aria-pressed={side === 'a'} onClick={() => setSide('a')} style={{ minHeight: 30, padding: '0 10px', fontSize: 13 }}>Before</button>
                <button aria-pressed={side === 'b'} onClick={() => setSide('b')} style={{ minHeight: 30, padding: '0 10px', fontSize: 13 }}>After</button>
              </div>
            )}
          </div>
          <div className="strip">
            {[...strip].reverse().map((p) => (
              <div key={p.id}>
                <button
                  data-pick={A?.id === p.id ? 'a' : B?.id === p.id ? 'b' : undefined}
                  aria-label={`${dateWithYear(p.day)}${A?.id === p.id ? ', before' : B?.id === p.id ? ', after' : ''}`}
                  onClick={() => {
                    const pickA = A?.day ?? null
                    const pickB = B?.day ?? null
                    if (mode !== 'pick') {
                      setMode('pick')
                      setPicked({ a: pickA, b: p.day })
                      return
                    }
                    setPicked(side === 'a' ? { a: p.day, b: pickB } : { a: pickA, b: p.day })
                    setSide(side === 'a' ? 'b' : 'a')
                  }}
                >
                  <PhotoView path={p.path} />
                </button>
                <div className="strip-day">{shortDate(p.day)}</div>
              </div>
            ))}
          </div>
          <p className="tiny muted">{mode === 'pick' ? `Tap a photo to set the ${side === 'a' ? 'before' : 'after'} side.` : 'Tap any photo to compare it with another.'}</p>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2>What changed</h2>
          <span className="recorded">{sa.count} vs {sb.count} check-in{sb.count === 1 ? '' : 's'}</span>
        </div>
        <p style={{ fontWeight: 650, marginBottom: 8 }}>{verdict(list)}</p>
        <div className="deltas">
          {list.map((c) => (
            <div className="delta" key={c.key}>
              <Icon name={c.icon} size={22} />
              <div>
                <div style={{ fontWeight: 700 }}>{c.label}</div>
                <div className="delta-vals">{c.key === 'overall' ? `${c.a.toFixed(1)} → ${c.b.toFixed(1)} of 5` : `${c.a.toFixed(1)} → ${c.b.toFixed(1)} of 4`}</div>
              </div>
              <span className={`pill ${c.tone}`}>{c.words}</span>
            </div>
          ))}
        </div>
        <p className="tiny muted" style={{ marginTop: 10 }}>
          Based on the levels you recorded{mode === 'pick' || mode === 'day' ? ' on those days' : ', averaged over each stretch'}. Light and angle change how photos look, so read them together with how your skin felt.
        </p>
      </section>

      {early && late && early !== late ? (
        <AiLookCard req={{ kind: 'compare', before: early, day: late, angle }} />
      ) : (
        <AiLookCard req={{ kind: 'day', day: late ?? now }} blocked="The AI compares two photos from different days. Pick two days with photos to compare them." />
      )}
    </div>
  )
}
