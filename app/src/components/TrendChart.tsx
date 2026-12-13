import { useMemo, useRef, useState } from 'react'
import { addDays, daysBetween, shortDate } from '../lib/dates'
import { Icon } from './Icon'

export type Point = { day: string; value: number | null }

/**
 * One measure over time: a single sage line (no legend needed), gaps where nothing was recorded, a soft
 * area, a crosshair with the day's value on hover or touch, and a table for anyone who'd rather read it.
 * `min`/`max` fix the scale (0–4 for concerns, 1–5 for overall) so charts read the same way.
 */
export function TrendChart({ title, icon, points, min, max, word, invert = false, showTable = false }: {
  title: string; icon: string; points: Point[]; min: number; max: number; word: (v: number) => string; invert?: boolean; showTable?: boolean
}) {
  const W = 340
  const H = 120
  const pad = { l: 6, r: 6, t: 10, b: 20 }
  const box = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const first = points[0]?.day
  const last = points[points.length - 1]?.day
  const span = first && last ? Math.max(1, daysBetween(first, last)) : 1
  const x = (day: string) => pad.l + (daysBetween(first!, day) / span) * (W - pad.l - pad.r)
  // concerns read best with "calmer" low on the chart; overall reads best with "better" high
  const y = (v: number) => {
    const t = (v - min) / (max - min)
    return pad.t + (invert ? t : 1 - t) * (H - pad.t - pad.b)
  }

  const recorded = points.filter((p): p is { day: string; value: number } => p.value != null)
  // the line breaks where more than four days in a row went unrecorded, so a gap never looks like a trend
  const segments = useMemo(() => {
    const segs: { day: string; value: number }[][] = []
    let cur: { day: string; value: number }[] = []
    let prev: string | null = null
    for (const p of recorded) {
      if (prev && daysBetween(prev, p.day) > 4) {
        if (cur.length) segs.push(cur)
        cur = []
      }
      cur.push(p)
      prev = p.day
    }
    if (cur.length) segs.push(cur)
    return segs
  }, [recorded])

  if (!first || !recorded.length)
    return (
      <div className="chart">
        <div className="chart-title"><Icon name={icon} size={20} />{title}</div>
        <p className="small muted">Nothing recorded in this stretch yet.</p>
      </div>
    )

  const path = (seg: { day: string; value: number }[]) => seg.map((p, i) => `${i ? 'L' : 'M'}${x(p.day).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')
  const base = invert ? pad.t : H - pad.b
  const area = (seg: { day: string; value: number }[]) =>
    seg.length > 1 ? `${path(seg)}L${x(seg[seg.length - 1].day).toFixed(1)} ${base}L${x(seg[0].day).toFixed(1)} ${base}Z` : ''

  const onMove = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    const px = ((clientX - r.left) / r.width) * W
    let best = 0
    let bestD = Infinity
    recorded.forEach((p, i) => {
      const d = Math.abs(x(p.day) - px)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    setHover(best)
  }
  const h = hover != null ? recorded[hover] : null
  const ticks = [first, addDays(first, Math.round(span / 2)), last]
  const latest = recorded[recorded.length - 1]

  return (
    <div className="chart">
      <div className="chart-title row between">
        <span className="row" style={{ gap: 8 }}><Icon name={icon} size={20} />{title}</span>
        <span className="small muted">Latest: {word(latest.value)}</span>
      </div>
      <div
        ref={box}
        className="chart-plot"
        style={{ position: 'relative', touchAction: 'pan-y' }}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerDown={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title} from ${shortDate(first)} to ${shortDate(last)}, latest ${word(latest.value)}`}>
          <g className="grid">
            {Array.from({ length: max - min + 1 }, (_, i) => (
              <line key={i} x1={pad.l} x2={W - pad.r} y1={y(min + i)} y2={y(min + i)} />
            ))}
          </g>
          {segments.map((s, i) => (
            <path key={`a${i}`} className="area" d={area(s)} />
          ))}
          {segments.map((s, i) => (s.length > 1 ? <path key={`l${i}`} className="line" d={path(s)} /> : <circle key={`l${i}`} className="pt" cx={x(s[0].day)} cy={y(s[0].value)} r={4} />))}
          <g className="axis">
            {ticks.map((t, i) => (
              <text key={i} x={x(t)} y={H - 4} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>
                {shortDate(t)}
              </text>
            ))}
          </g>
          {h && (
            <>
              <line className="cross" x1={x(h.day)} x2={x(h.day)} y1={pad.t} y2={H - pad.b} />
              <circle className="pt" cx={x(h.day)} cy={y(h.value)} r={5} />
            </>
          )}
        </svg>
        {h && (
          <div className="chart-tip" style={{ left: `${Math.min(85, Math.max(15, (x(h.day) / W) * 100))}%`, top: -30 }}>
            {shortDate(h.day)} · {word(h.value)}
          </div>
        )}
      </div>
      {showTable && (
        <table className="data" style={{ marginTop: 8 }}>
          <thead><tr><th>Day</th><th>{title}</th></tr></thead>
          <tbody>
            {[...recorded].reverse().slice(0, 30).map((p) => (
              <tr key={p.day}><td>{shortDate(p.day)}</td><td>{word(p.value)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
