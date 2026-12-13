import { useRef, useState } from 'react'
import { FLEET } from '../site/content.js'
import { clamp, smoother, tiltHandlers, useSectionFrame } from '../site/hooks.js'
import { useSite } from '../site/useSite.js'
import { LazyVideo } from '../components/LazyVideo.jsx'
import { Reveal } from '../components/Reveal.jsx'
import { DetailDialog } from '../components/DetailDialog.jsx'

const N = FLEET.length

export function Aircraft() {
  const { audio, reduced } = useSite()
  const sectionRef = useRef(null)
  const cardRefs = useRef([])
  const pos = useRef(0)
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(null)
  const activeRef = useRef(0)

  useSectionFrame(sectionRef, (rect, vh, dt) => {
    // Section progress 0..1 while the sticky stage is pinned.
    const range = rect.height - vh
    const p = clamp(-rect.top / range)
    // Dwell on each card, then ease to the next one.
    const raw = p * (N - 1)
    const base = Math.min(N - 2, Math.floor(raw))
    const t = raw - base
    const target = base + smoother((t - 0.22) / 0.56)
    if (reduced || dt === 0) pos.current = Math.round(target)
    else pos.current += (target - pos.current) * Math.min(1, dt * 7)
    const cur = pos.current

    const card = cardRefs.current[0]
    const h = card ? card.offsetHeight : 300
    for (let i = 0; i < N; i++) {
      const el = cardRefs.current[i]
      if (!el) continue
      const d = i - cur
      const ad = Math.abs(d)
      const y = d * h * 1.02
      const s = 1 - 0.2 * Math.min(ad, 1.5)
      el.style.transform = `translate3d(-50%, calc(-50% + ${y.toFixed(1)}px), 0) scale(${s.toFixed(4)})`
      el.style.setProperty('--shade', (0.68 * Math.min(ad, 1)).toFixed(3))
      el.style.opacity = String(clamp(1.9 - ad * 0.75))
      el.style.zIndex = String(10 - Math.round(ad))
    }
    const idx = Math.round(cur)
    if (idx !== activeRef.current) {
      activeRef.current = idx
      setActive(idx)
    }
  })

  const item = FLEET[active]

  return (
    <section id="aircraft" ref={sectionRef} className="aircraft" style={{ '--count': N }} aria-label="Aircraft">
      <div className="aircraft-stage">
        <header className="aircraft-head">
          <p className="eyebrow">The Fleet</p>
          <h2 className="display">
            Five finishes.
            <br />
            <em>One standard</em> of quiet.
          </h2>
          <p className="aircraft-note">Scroll to see each edition. Select a card to see it up close.</p>
        </header>

        <div className="reel" role="list" aria-label="Aircraft editions">
          {FLEET.map((f, i) => (
            <div
              key={f.id}
              role="listitem"
              className={`reel-card ${i === active ? 'is-active' : ''}`}
              ref={(el) => (cardRefs.current[i] = el)}
            >
              <button
                type="button"
                className="tilt-card"
                aria-label={`${f.name}, ${f.finish}: view details`}
                onClick={() => {
                  audio.cue('select')
                  setOpen(i)
                }}
                onPointerEnter={() => audio.cue('hover')}
                {...tiltHandlers(5, !reduced && i === active)}
              >
                <LazyVideo className="card-video" src={f.src} poster={f.poster} active={Math.abs(i - active) <= 1} />
                <span className="card-shade" aria-hidden="true" />
                <span className="card-edge" aria-hidden="true" />
                <span className="card-tag">
                  <span>{f.finish}</span>
                  <span className="card-open" aria-hidden="true">+</span>
                </span>
              </button>
            </div>
          ))}
        </div>

        <aside className="aircraft-desc" aria-live="polite">
          <div className="desc-count">
            <Reveal k={active} className="desc-num">{String(active + 1).padStart(2, '0')}</Reveal>
            <span className="desc-total">/ {String(N).padStart(2, '0')}</span>
          </div>
          <ol className="desc-ticks" aria-hidden="true">
            {FLEET.map((f, i) => (
              <li key={f.id} className={i === active ? 'on' : i < active ? 'past' : ''} />
            ))}
          </ol>
          <Reveal k={active} as="p" className="desc-finish">{item.finish}</Reveal>
          <Reveal k={active} as="h3" className="desc-name" delay={60}>{item.name}</Reveal>
          <Reveal k={active} as="p" className="desc-line" delay={120}>{item.line}</Reveal>
        </aside>
      </div>

      <DetailDialog
        open={open !== null}
        onClose={() => setOpen(null)}
        item={open !== null ? FLEET[open] : null}
        eyebrow={open !== null ? `${String(open + 1).padStart(2, '0')} · ${FLEET[open].finish}` : ''}
      />
    </section>
  )
}
