import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { addDays, monthLabel, relativeDay, today } from '../lib/dates'
import { ANGLES, levelWord, METRICS, overallWord, tag } from '../lib/skin'
import { warm } from '../lib/photos'
import { mock } from '../lib/mock'
import { Icon } from '../components/Icon'
import { Meter } from '../components/Scale'
import { PhotoView } from '../components/Photo'
import { TrendChart, type Point } from '../components/TrendChart'
import type { Angle, Checkin } from '../lib/types'

type View = 'timeline' | 'photos' | 'trends'

/** Every check-in: as a timeline, as a wall of photos, or as trends over time. */
export function JournalPage() {
  const [params, setParams] = useSearchParams()
  const view = (params.get('view') as View) || 'timeline'
  const setView = (v: View) => setParams(v === 'timeline' ? {} : { view: v }, { replace: true })
  return (
    <div className="page">
      <div className="topbar"><h1>Journal</h1></div>
      <div className="seg" role="group" aria-label="Show">
        {(['timeline', 'photos', 'trends'] as View[]).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>
            <Icon name={v === 'timeline' ? 'journal' : v === 'photos' ? 'grid' : 'chart'} size={18} play={view === v} key={String(view === v)} />
            {v === 'timeline' ? 'Timeline' : v === 'photos' ? 'Photos' : 'Trends'}
          </button>
        ))}
      </div>
      {view === 'timeline' ? <Timeline /> : view === 'photos' ? <Photos /> : <Trends />}
    </div>
  )
}

function Timeline() {
  const { data } = useStore()
  const [shown, setShown] = useState(40)
  const list = useMemo(() => data.checkins.slice(0, shown), [data.checkins, shown])
  const focus = data.settings.focus.length ? data.settings.focus.slice(0, 2) : (['acne', 'redness'] as const)
  useEffect(() => {
    if (!mock) void warm(data.photos.filter((p) => list.some((c) => c.id === p.checkin_id)).map((p) => p.path))
  }, [data.photos, list])

  if (!data.checkins.length)
    return (
      <div className="empty">
        <Icon name="journal" size={40} />
        <p>Your journal starts with today’s check-in.</p>
        <Link className="btn" to="/check-in">Check in</Link>
      </div>
    )

  const groups: { month: string; items: Checkin[] }[] = []
  for (const c of list) {
    const m = c.day.slice(0, 7)
    const g = groups[groups.length - 1]
    if (g?.month === m) g.items.push(c)
    else groups.push({ month: m, items: [c] })
  }
  return (
    <div className="list">
      {groups.map((g) => (
        <div key={g.month} className="list">
          <p className="month-head">{monthLabel(g.month + '-01')}</p>
          {g.items.map((c) => {
            const ph = data.photos.find((p) => p.checkin_id === c.id && p.angle === 'front') ?? data.photos.find((p) => p.checkin_id === c.id)
            return (
              <Link key={c.id} to={`/journal/${c.day}`} className="entry">
                {ph ? <PhotoView path={ph.path} /> : <div className="ph ph-empty" style={{ width: 64, height: 76 }}><Icon name="note" /></div>}
                <div className="grow">
                  <div className="row between">
                    <span className="entry-date">{relativeDay(c.day)}</span>
                    <span className="small muted">{c.overall ? overallWord(c.overall) : ''}</span>
                  </div>
                  <div className="row small muted" style={{ gap: 12, margin: '3px 0' }}>
                    {focus.map((k) => (
                      <span key={k} className="row" style={{ gap: 5 }} title={`${METRICS.find((m) => m.key === k)!.label}: ${levelWord(c[k])}`}>
                        <Icon name={METRICS.find((m) => m.key === k)!.icon} size={15} />
                        <Meter value={c[k]} />
                      </span>
                    ))}
                    {c.tags.slice(0, 3).map((t) => tag(t) && <Icon key={t} name={tag(t)!.icon} size={15} label={tag(t)!.label} />)}
                  </div>
                  {c.note && <p className="entry-note">{c.note}</p>}
                </div>
              </Link>
            )
          })}
        </div>
      ))}
      {data.checkins.length > shown && (
        <button className="btn soft" onClick={() => setShown((n) => n + 60)}>Show earlier</button>
      )}
    </div>
  )
}

function Photos() {
  const { data } = useStore()
  const have = ANGLES.filter((a) => data.photos.some((p) => p.angle === a.key))
  const [angle, setAngle] = useState<Angle>(have[0]?.key ?? 'front')
  const [shown, setShown] = useState(60)
  const list = useMemo(() => data.photos.filter((p) => p.angle === angle).slice(0, shown), [data.photos, angle, shown])
  useEffect(() => {
    if (!mock) void warm(list.map((p) => p.path))
  }, [list])
  if (!data.photos.length)
    return (
      <div className="empty">
        <Icon name="camera" size={40} />
        <p>No photos yet. Take one with today’s check-in, in the same spot and light each day.</p>
      </div>
    )
  return (
    <>
      {have.length > 1 && (
        <div className="chips">
          {have.map((a) => (
            <button key={a.key} className="chip" aria-pressed={angle === a.key} onClick={() => setAngle(a.key)}>{a.label}</button>
          ))}
        </div>
      )}
      <div className="thumb-grid">
        {list.map((p) => (
          <Link key={p.id} to={`/journal/${p.day}`} aria-label={relativeDay(p.day)}>
            <PhotoView path={p.path} tag={relativeDay(p.day)} />
          </Link>
        ))}
      </div>
      {data.photos.filter((p) => p.angle === angle).length > shown && <button className="btn soft" onClick={() => setShown((n) => n + 60)}>Show earlier</button>}
    </>
  )
}

function Trends() {
  const { data } = useStore()
  const [span, setSpan] = useState<30 | 90 | 365>(30)
  const [table, setTable] = useState(false)
  const end = today()
  const start = addDays(end, -(span - 1))
  const days = useMemo(() => {
    const out: string[] = []
    for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
    return out
  }, [start, end])
  const byDay = useMemo(() => new Map(data.checkins.map((c) => [c.day, c])), [data.checkins])
  const series = (pick: (c: Checkin) => number | null): Point[] => days.map((day) => ({ day, value: byDay.has(day) ? pick(byDay.get(day)!) : null }))
  const focus = data.settings.focus
  const ordered = [...METRICS].sort((a, b) => Number(focus.includes(b.key)) - Number(focus.includes(a.key)))
  const recorded = data.checkins.filter((c) => c.day >= start).length

  return (
    <>
      <div className="row between">
        <div className="seg" role="group" aria-label="Time span" style={{ flex: 1 }}>
          {([30, 90, 365] as const).map((s) => (
            <button key={s} aria-pressed={span === s} onClick={() => setSpan(s)}>{s === 365 ? 'Year' : `${s} days`}</button>
          ))}
        </div>
        <button className="icon-btn" onClick={() => setTable((t) => !t)} aria-pressed={table} aria-label={table ? 'Hide tables' : 'Show as tables'} title="Show as tables">
          <Icon name="note" />
        </button>
      </div>
      <p className="small muted">
        {recorded} check-in{recorded === 1 ? '' : 's'} in this stretch. Concerns read calmer toward the bottom; overall feels better toward the top. Gaps are days without a check-in.
      </p>
      <section className="card stack">
        <TrendChart title="Overall" icon="overall" points={series((c) => c.overall)} min={1} max={5} word={overallWord} showTable={table} />
      </section>
      {ordered.map((m) => (
        <section className="card" key={m.key}>
          <TrendChart title={m.label} icon={m.icon} points={series((c) => c[m.key])} min={0} max={4} word={levelWord} showTable={table} />
        </section>
      ))}
      <p className="tiny muted center">These are the levels you recorded, not a medical assessment.</p>
    </>
  )
}
