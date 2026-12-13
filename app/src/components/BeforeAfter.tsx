import { useState } from 'react'
import { usePhotoUrl } from '../lib/photos'
import { Icon } from './Icon'

/**
 * Before and after in one frame: drag (or use the arrow keys on) the handle to wipe between them.
 * A range input does the work, so it's reachable by keyboard and screen readers too.
 */
export function BeforeAfter({ before, after, beforeLabel, afterLabel }: { before: string; after: string; beforeLabel: string; afterLabel: string }) {
  const [cut, setCut] = useState(50)
  const a = usePhotoUrl(before)
  const b = usePhotoUrl(after)
  return (
    <div className="ba" style={{ ['--cut' as string]: `${cut}%` }}>
      {a && <img src={a} alt={`Before: ${beforeLabel}`} draggable={false} />}
      {b && <img className="ba-after" src={b} alt={`After: ${afterLabel}`} draggable={false} />}
      <span className="ba-label l">{beforeLabel}</span>
      <span className="ba-label r">{afterLabel}</span>
      <div className="ba-handle">
        <span className="ba-knob">
          <Icon name="slider" size={22} />
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={cut}
        onChange={(e) => setCut(Number(e.target.value))}
        aria-label={`Slide between ${beforeLabel} and ${afterLabel}`}
      />
    </div>
  )
}
