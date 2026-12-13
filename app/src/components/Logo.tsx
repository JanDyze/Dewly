import { useId } from 'react'

// Dewly's butterfly: two leaf-shaped upper wings and two small rounded lower wings, in soft peach.
// The drawing is shared by the app and the home-screen icons: scripts/make-icons.mjs reads WING from this
// file (npm run icons), and writes public/favicon.svg from it too.
//
// Animation (logo.css):
//   intro  the butterfly flutters in from below, its flaps slowing as it settles, then the name rises
//   idle   resting, floating a little, with two soft flaps every few seconds
//   still  no motion at all

export const WING = {
  // the right half; the left is the same drawing mirrored about x = 60. Measured from the concept art: a leaf
  // with its sharp tip in the top outer corner, and an egg pointed at the body. The body (hinge) is at (60, 68).
  upper: 'M62 68.5C61 39 77 12 106 11Q117.5 10.2 116.3 18C114.5 37 104.5 52.5 92.5 57.8C86 60 76 60.3 70.2 60.9C65.6 61.6 62.5 64.3 62 68.5Z',
  lower: 'M62.4 80.6C62.4 72 69.2 63.4 79 63C87 62.6 92.6 66.6 92.2 72.6C91.8 80.2 85 88 77.6 88.6C70.6 89.2 64.8 86.2 62.4 80.6Z',
}

type Mode = 'intro' | 'idle' | 'still'

/** The butterfly alone. */
export function Butterfly({ size = 40, mode = 'still', className = '' }: { size?: number; mode?: Mode; className?: string }) {
  return (
    <svg className={`bfly is-${mode} ${className}`} width={size} height={(size * 100) / 120} viewBox="0 0 120 100" aria-hidden="true">
      <ButterflyBody />
    </svg>
  )
}

function ButterflyBody() {
  // each drawing gets its own gradient id: a shared one breaks when the first copy is hidden
  const grad = `bfly-up-${useId().replace(/:/g, '')}`
  return (
    <>
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop className="bfly-stop-a" offset="0" />
          <stop className="bfly-stop-b" offset="1" />
        </linearGradient>
      </defs>
      <g className="bfly-fly">
        <g className="bfly-half bfly-r">
          <path className="bfly-up" d={WING.upper} fill={`url(#${grad})`} />
          <path className="bfly-lo" d={WING.lower} />
        </g>
        <g className="bfly-half bfly-l">
          <g transform="matrix(-1 0 0 1 120 0)">
            <path className="bfly-up" d={WING.upper} fill={`url(#${grad})`} />
            <path className="bfly-lo" d={WING.lower} />
          </g>
        </g>
      </g>
    </>
  )
}

/** The butterfly over the name. `intro` plays the full entrance once. */
export function Logo({ width = 180, mode = 'still' }: { width?: number; mode?: Mode }) {
  return (
    <svg className={`logo bfly is-${mode}`} width={width} height={(width * 150) / 160} viewBox="-20 0 160 150" role="img" aria-label="Dewly">
      <g transform="translate(16 4) scale(0.73)">
        <ButterflyBody />
      </g>
      <text className="logo-word" x="60" y="132" textAnchor="middle">
        {'Dewly'.split('').map((ch, i) => (
          <tspan key={i} className="logo-letter" style={{ animationDelay: `${0.95 + i * 0.07}s` }}>
            {ch}
          </tspan>
        ))}
      </text>
    </svg>
  )
}

/** Butterfly and name side by side, for headers. */
export function Brand({ size = 26, mode = 'idle' }: { size?: number; mode?: Mode }) {
  return (
    <span className="brand">
      <Butterfly size={size * 1.35} mode={mode} />
      <span className="brand-word" style={{ fontSize: size }}>Dewly</span>
    </span>
  )
}
