import { useId } from 'react'

// Dewly's butterfly: two leaf-shaped upper wings and two small rounded lower wings, in soft peach.
// The drawing is shared by the app and the home-screen icons: scripts/make-icons.mjs reads WING from this
// file (npm run icons). public/favicon.svg is drawn from the same numbers; update it by hand if they change.
//
// Animation (logo.css):
//   intro  a drop of dew falls, the wings unfold out of it, flap once, and the name rises letter by letter
//   idle   resting, with a slow breath of the wings every few seconds
//   still  no motion at all

export const WING = {
  // the right half; the left is the same drawing mirrored about x = 60
  upper: 'M62.5 61C59.5 44 60 22 69 11.5 75 4.5 88.5 2.5 101.5 3 104 20 97 41 85 52.5 79 58 71 61 62.5 61Z',
  lower: 'M62.5 66.5C69 63 79.5 63 85 68.5 90.5 74.5 89 85.5 81.5 90 74.5 94 67 90.5 64 83.5 62 78.5 61.8 72 62.5 66.5Z',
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
      <circle className="bfly-dew" cx="60" cy="63" r="5.2" />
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
      <circle className="bfly-ripple" cx="60" cy="63" r="6" />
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
          <tspan key={i} className="logo-letter" style={{ animationDelay: `${1.05 + i * 0.09}s` }}>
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
