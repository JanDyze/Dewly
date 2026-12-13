import { LEVELS, OVERALL } from '../lib/skin'
import { Icon } from './Icon'
import { WING } from './Logo'

/** 0–4 for one concern, as five tappable words. Tapping the chosen one again clears it. */
export function Scale({ value, onChange, label, icon }: { value: number | null; onChange: (v: number | null) => void; label: string; icon: string }) {
  return (
    <div className="scale-row" role="group" aria-label={label}>
      <div className="scale-title">
        <Icon name={icon} size={22} play={value != null} key={String(value)} />
        {label}
      </div>
      <div className={`scale${value != null && value <= 1 ? ' calm' : ''}`}>
        {LEVELS.map((l, i) => (
          <button key={l} type="button" aria-pressed={value === i} onClick={() => onChange(value === i ? null : i)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Overall feeling, 1–5: a butterfly that opens wider the better it feels. */
export function OverallPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="moods" role="group" aria-label="How does your skin feel overall?">
      {OVERALL.map((l, i) => (
        <button key={l} type="button" className="mood" aria-pressed={value === i + 1} onClick={() => onChange(value === i + 1 ? null : i + 1)}>
          <MiniWings open={0.35 + i * 0.16} active={value === i + 1} />
          {l}
        </button>
      ))}
    </div>
  )
}

/** A butterfly with its wings partly open: 0.35 nearly closed, 1 fully open. */
export function MiniWings({ open, active = false, size = 34 }: { open: number; active?: boolean; size?: number }) {
  return (
    <svg className="bfly" data-active={active || undefined} width={size} height={size * 0.8} viewBox="0 0 120 100" aria-hidden="true">
      <g style={{ transform: `scaleX(${open})`, transformOrigin: '60px 68px' }}>
        <path d={WING.upper} fill="var(--wing-bottom)" />
        <path d={WING.lower} fill="var(--wing-top)" />
        <g transform="matrix(-1 0 0 1 120 0)">
          <path d={WING.upper} fill="var(--wing-bottom)" />
          <path d={WING.lower} fill="var(--wing-top)" />
        </g>
      </g>
    </svg>
  )
}

/** A recorded level as five small bars. */
export function Meter({ value, max = 4 }: { value: number | null; max?: number }) {
  const v = value == null ? 0 : Math.round(value)
  return (
    <span className={`meter${v <= 1 ? ' calm' : ''}`} aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={i < v ? 'on' : ''} />
      ))}
    </span>
  )
}
