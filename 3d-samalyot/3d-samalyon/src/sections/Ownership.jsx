import { useCallback, useEffect, useRef, useState } from 'react'
import { OWNERSHIP } from '../site/content.js'
import { tiltHandlers } from '../site/hooks.js'
import { useSite } from '../site/useSite.js'
import { requestContact } from '../site/scroll.js'
import { LazyVideo } from '../components/LazyVideo.jsx'
import { Reveal } from '../components/Reveal.jsx'

const N = OWNERSHIP.length
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/** Shortest signed distance on the ring. */
function ringDelta(i, pos) {
  let d = i - pos
  d = ((((d + N / 2) % N) + N) % N) - N / 2
  return d
}

export function Ownership() {
  const { audio, reduced } = useSite()
  const stageRef = useRef(null)
  const cardRefs = useRef([])
  const pos = useRef(0)
  const anim = useRef(null)
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)

  const layout = useCallback(() => {
    const stage = stageRef.current
    if (!stage) return
    const w = stage.clientWidth
    const k = Math.min(1, w / 1000) // tighter arc on narrow screens
    for (let i = 0; i < N; i++) {
      const el = cardRefs.current[i]
      if (!el) continue
      const d = ringDelta(i, pos.current)
      const ad = Math.abs(d)
      const sgn = Math.sign(d)
      // Shallow arc: sideways, lower, deeper, angled toward the centre.
      const x = sgn * (ad * 300 - Math.max(0, ad - 1) * 70) * k
      const y = Math.pow(ad, 1.35) * 46 * k
      const z = -ad * 230
      const ry = -d * 24
      const rz = d * 2.5
      const s = 1 - Math.min(ad, 2.6) * 0.13
      el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${s.toFixed(4)})`
      el.style.opacity = String(Math.max(0, Math.min(1, 2.7 - ad)))
      el.style.zIndex = String(100 - Math.round(ad * 10))
      el.style.setProperty('--shade', (Math.min(ad, 1.6) * 0.42).toFixed(3))
      el.style.visibility = ad > 2.7 ? 'hidden' : 'visible'
    }
  }, [])

  useEffect(() => {
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(stageRef.current)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(anim.current?.raf)
    }
  }, [layout])

  const go = useCallback(
    (dir) => {
      if (anim.current?.running) return // finish the current move first
      const from = pos.current
      const to = from + dir
      const dur = reduced ? 260 : 950
      const start = performance.now()
      const next = (((Math.round(to) % N) + N) % N)
      activeRef.current = next
      setActive(next)
      audio.cue('move')
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur)
        pos.current = from + (to - from) * ease(t)
        layout()
        if (t < 1) anim.current.raf = requestAnimationFrame(step)
        else {
          pos.current = ((Math.round(to) % N) + N) % N
          anim.current.running = false
          layout()
        }
      }
      anim.current = { running: true, raf: requestAnimationFrame(step) }
    },
    [audio, layout, reduced],
  )

  // Horizontal swipe (touch / pen). Vertical drags keep scrolling the page.
  const swipe = useRef(null)
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse') return
    swipe.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e) => {
    const s = swipe.current
    swipe.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
    }
  }

  const item = OWNERSHIP[active]

  return (
    <section id="ownership" className="ownership" aria-labelledby="own-title">
      <div className="own-text">
        <p className="eyebrow">Ownership</p>
        <h2 id="own-title" className="sr-only">Ownership</h2>
        <div aria-live="polite">
          <Reveal k={active} as="p" className="own-label">{item.label}</Reveal>
          <Reveal k={active} as="h3" className="display own-headline" delay={60}>{item.title}</Reveal>
          <Reveal k={active} as="p" className="own-body" delay={140}>{item.body}</Reveal>
        </div>
        <button type="button" className="btn btn-solid" onClick={() => requestContact('Ownership', reduced)}>
          Discuss Ownership
          <span className="arrow" aria-hidden="true" />
        </button>
      </div>

      <div
        className="own-carousel"
        role="region"
        aria-roledescription="carousel"
        aria-label="Ownership highlights"
        tabIndex={0}
        onKeyDown={onKeyDown}
      >
        <div className="own-stage" ref={stageRef} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
          {OWNERSHIP.map((o, i) => {
            const isActive = i === active
            return (
              <div
                key={o.id}
                className={`own-card ${isActive ? 'is-active' : ''}`}
                ref={(el) => (cardRefs.current[i] = el)}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${N}: ${o.label}`}
                aria-hidden={!isActive}
                onPointerEnter={() => audio.cue('hover')}
                onClick={() => !isActive && go(ringDelta(i, active) > 0 ? 1 : -1)}
              >
                <div className="tilt-card" {...tiltHandlers(4, !reduced && isActive)}>
                  <LazyVideo
                    className="card-video"
                    src={o.src}
                    poster={o.poster}
                    active={Math.abs(ringDelta(i, active)) <= 1}
                  />
                  <span className="card-shade" aria-hidden="true" />
                  <span className="card-edge" aria-hidden="true" />
                  <span className="card-tag"><span>{o.label}</span></span>
                </div>
              </div>
            )
          })}
        </div>
        <div className="own-controls">
          <button type="button" className="round-btn" onClick={() => go(-1)} aria-label="Previous">
            <span className="chev left" aria-hidden="true" />
          </button>
          <span className="own-count" aria-hidden="true">
            {String(active + 1).padStart(2, '0')} <i /> {String(N).padStart(2, '0')}
          </span>
          <button type="button" className="round-btn" onClick={() => go(1)} aria-label="Next">
            <span className="chev right" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
