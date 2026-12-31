import { useMemo } from 'react'
import './WelcomeScreen.css'

const seeded = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function Corner({ className }) {
  return (
    <svg className={className} viewBox="0 0 140 140" fill="none" aria-hidden="true">
      <path d="M10 92 L10 10 L92 10" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M10 62 L10 10 L62 10" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.55" strokeLinecap="round" />
      <path d="M26 26 C50 22 72 34 84 58" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.7" strokeLinecap="round" />
      <path d="M36 16 C40 34 34 48 18 58" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.6" strokeLinecap="round" />
      <circle cx="10" cy="10" r="2.2" fill="currentColor" fillOpacity="0.85" />
      <circle cx="56" cy="36" r="1.2" fill="currentColor" fillOpacity="0.5" />
    </svg>
  )
}

function BotanicalSprig({ className }) {
  return (
    <svg className={className} viewBox="0 0 240 360" fill="none" aria-hidden="true">
      <path d="M40 360 C55 260 88 170 150 72" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M64 266 C32 250 18 222 22 198 C52 206 70 232 64 266 Z" stroke="currentColor" strokeWidth="1" />
      <path d="M82 212 C112 198 132 172 130 146 C102 154 84 180 82 212 Z" stroke="currentColor" strokeWidth="1" />
      <path d="M104 152 C74 134 64 106 72 84 C98 96 112 122 104 152 Z" stroke="currentColor" strokeWidth="1" />
      <path d="M128 104 C152 92 168 70 166 48 C142 56 128 78 128 104 Z" stroke="currentColor" strokeWidth="1" />
      <g transform="translate(152 70)">
        <path d="M0 -28 C10 -16 12 -6 0 0 C-12 -6 -10 -16 0 -28 Z" stroke="currentColor" strokeWidth="1" />
        <path d="M0 -28 C10 -16 12 -6 0 0 C-12 -6 -10 -16 0 -28 Z" stroke="currentColor" strokeWidth="1" transform="rotate(72)" />
        <path d="M0 -28 C10 -16 12 -6 0 0 C-12 -6 -10 -16 0 -28 Z" stroke="currentColor" strokeWidth="1" transform="rotate(144)" />
        <path d="M0 -28 C10 -16 12 -6 0 0 C-12 -6 -10 -16 0 -28 Z" stroke="currentColor" strokeWidth="1" transform="rotate(216)" />
        <path d="M0 -28 C10 -16 12 -6 0 0 C-12 -6 -10 -16 0 -28 Z" stroke="currentColor" strokeWidth="1" transform="rotate(288)" />
        <circle r="3.2" fill="currentColor" fillOpacity="0.5" stroke="none" />
      </g>
      <g transform="translate(48 318)" opacity="0.7">
        <path d="M0 -16 C6 -9 7 -3 0 0 C-7 -3 -6 -9 0 -16 Z" stroke="currentColor" strokeWidth="0.9" />
        <path d="M0 -16 C6 -9 7 -3 0 0 C-7 -3 -6 -9 0 -16 Z" stroke="currentColor" strokeWidth="0.9" transform="rotate(72)" />
        <path d="M0 -16 C6 -9 7 -3 0 0 C-7 -3 -6 -9 0 -16 Z" stroke="currentColor" strokeWidth="0.9" transform="rotate(144)" />
        <path d="M0 -16 C6 -9 7 -3 0 0 C-7 -3 -6 -9 0 -16 Z" stroke="currentColor" strokeWidth="0.9" transform="rotate(216)" />
        <path d="M0 -16 C6 -9 7 -3 0 0 C-7 -3 -6 -9 0 -16 Z" stroke="currentColor" strokeWidth="0.9" transform="rotate(288)" />
      </g>
    </svg>
  )
}

export default function WelcomeScreen({ leaving, onBegin }) {
  const motes = useMemo(() => Array.from({ length: 42 }, (_, i) => ({
    left: `${(seeded(i + 1) * 96 + 2).toFixed(2)}%`,
    top: `${(seeded(i + 41) * 92 + 4).toFixed(2)}%`,
    size: `${(1.2 + seeded(i + 81) * 2.8).toFixed(2)}px`,
    dur: `${(6 + seeded(i + 121) * 8).toFixed(2)}s`,
    delay: `${(-seeded(i + 161) * 14).toFixed(2)}s`,
  })), [])

  const dust = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    left: `${(seeded(i + 501) * 100).toFixed(2)}%`,
    top: `${(seeded(i + 541) * 100).toFixed(2)}%`,
    size: `${(2.5 + seeded(i + 581) * 4.5).toFixed(2)}px`,
    dur: `${(9 + seeded(i + 621) * 10).toFixed(2)}s`,
    delay: `${(-seeded(i + 661) * 18).toFixed(2)}s`,
    drift: `${(-18 + seeded(i + 701) * 36).toFixed(0)}px`,
  })), [])

  const bokeh = useMemo(() => Array.from({ length: 14 }, (_, i) => ({
    left: `${(seeded(i + 211) * 92).toFixed(2)}%`,
    top: `${(seeded(i + 251) * 88).toFixed(2)}%`,
    size: `${(44 + seeded(i + 291) * 140).toFixed(0)}px`,
    dur: `${(12 + seeded(i + 331) * 10).toFixed(2)}s`,
    delay: `${(-seeded(i + 371) * 20).toFixed(2)}s`,
  })), [])

  return (
    <section className={`welcome-screen${leaving ? ' is-leaving' : ''}`} aria-label="Welcome">
      <div className="welcome-screen__bg" aria-hidden="true">
        <div className="welcome-screen__glow welcome-screen__glow--center" />
        <div className="welcome-screen__glow welcome-screen__glow--left" />
        <div className="welcome-screen__rays" />
        <div className="welcome-screen__bokeh">
          {bokeh.map((b, i) => (
            <span
              key={i}
              style={{ left: b.left, top: b.top, width: b.size, height: b.size, animationDuration: b.dur, animationDelay: b.delay }}
            />
          ))}
        </div>
        <Corner className="welcome-screen__corner welcome-screen__corner--tl" />
        <Corner className="welcome-screen__corner welcome-screen__corner--tr" />
        <Corner className="welcome-screen__corner welcome-screen__corner--bl" />
        <Corner className="welcome-screen__corner welcome-screen__corner--br" />
        <BotanicalSprig className="welcome-screen__sprig welcome-screen__sprig--left" />
        <BotanicalSprig className="welcome-screen__sprig welcome-screen__sprig--right" />
        <div className="welcome-screen__motes">
          {motes.map((m, i) => (
            <span
              key={i}
              style={{ left: m.left, top: m.top, width: m.size, height: m.size, animationDuration: m.dur, animationDelay: m.delay }}
            />
          ))}
        </div>
        <div className="welcome-screen__dust">
          {dust.map((d, i) => (
            <span
              key={i}
              style={{ left: d.left, top: d.top, width: d.size, height: d.size, animationDuration: d.dur, animationDelay: d.delay, ['--drift']: d.drift }}
            />
          ))}
        </div>
        <div className="welcome-screen__vignette" />
      </div>

      <div className="welcome-screen__hero">
        <div className="welcome-screen__ornament" aria-hidden="true">
          <span className="welcome-screen__rule" />
          <span className="welcome-screen__gem" />
          <span className="welcome-screen__rule welcome-screen__rule--flip" />
        </div>

        <h1 className="welcome-screen__title">Some moments deserve to bloom forever.</h1>

        <p className="welcome-screen__subtitle">A beautiful little experience is waiting for you.</p>

        <button type="button" className="welcome-screen__cta" onClick={onBegin} disabled={leaving}>
          <span className="welcome-screen__cta-label">✦ Press to Begin the Experience ✦</span>
        </button>
      </div>

      <aside className="welcome-screen__note">
        <p className="welcome-screen__note-title">For the fullest experience...</p>
        <p className="welcome-screen__note-body">
          This little world was made to be experienced on a larger screen. For the best visuals, immersive details, and a little extra magic, I recommend opening it on your{' '}
          <span className="welcome-screen__device">LAPTOP OR DESKTOP</span>.
        </p>
        <p className="welcome-screen__note-closing">Take a moment. Put on your headphones. Let the experience unfold. ♡</p>
      </aside>
    </section>
  )
}
