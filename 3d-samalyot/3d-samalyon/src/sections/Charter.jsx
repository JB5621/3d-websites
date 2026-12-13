import { useEffect, useRef, useState } from 'react'
import { BENEFITS, media } from '../site/content.js'
import { clamp, smoother, useSectionFrame } from '../site/hooks.js'
import { useSite } from '../site/useSite.js'
import { requestContact } from '../site/scroll.js'
import { LazyVideo } from '../components/LazyVideo.jsx'
import { TopDownJet } from '../experience/TopDownJet.js'

const FEATURE = media('charter-feature')

export function Charter() {
  const { reduced } = useSite()
  const filmRef = useRef(null)
  const frameRef = useRef(null)
  const mediaRef = useRef(null)
  const listRef = useRef(null)
  const jetHostRef = useRef(null)
  const jetRef = useRef(null)
  const itemRefs = useRef([])
  const [shown, setShown] = useState(false)
  const [activeBenefit, setActiveBenefit] = useState(0)
  const shownRef = useRef(false)
  const benefitRef = useRef(0)
  const timeRef = useRef(0)

  // Film panel: expands from an inset rounded frame to nearly full width.
  useSectionFrame(filmRef, (rect, vh) => {
    const e = reduced ? 1 : smoother((vh - rect.top) / (vh * 0.9))
    const i = 1 - e
    const f = frameRef.current
    f.style.setProperty('--inset-x', `${(1.5 + i * 12.5).toFixed(2)}vw`)
    f.style.setProperty('--inset-y', `${(i * 6).toFixed(2)}svh`)
    f.style.setProperty('--radius', `${(6 + i * 26).toFixed(1)}px`)
    // Parallax inside the frame across the whole pass.
    const pass = clamp((vh - rect.top) / (rect.height + vh))
    if (mediaRef.current && !reduced) {
      mediaRef.current.style.transform = `translate3d(0, ${((pass - 0.5) * -9).toFixed(2)}%, 0) scale(1.16)`
    }
    const s = e > 0.82
    if (s !== shownRef.current) {
      shownRef.current = s
      setShown(s)
    }
  })

  useEffect(() => {
    let jet
    try {
      jet = new TopDownJet(jetHostRef.current)
    } catch {
      return // no WebGL: the list still reads fine without the aircraft
    }
    jetRef.current = jet
    return () => {
      jet.dispose()
      jetRef.current = null
    }
  }, [])

  // Benefits: the aircraft glides from item to item as the list scrolls past.
  useSectionFrame(listRef, (rect, vh, dt) => {
    timeRef.current += dt
    const items = itemRefs.current.filter(Boolean)
    if (!items.length) return
    const host = jetHostRef.current.getBoundingClientRect()
    const centres = items.map((el) => {
      const r = el.getBoundingClientRect()
      return r.top + r.height / 2
    })
    // Which item is nearest the reading line (slightly above centre)?
    const line = vh * 0.48
    let idx = 0
    for (let k = 0; k < centres.length; k++) if (Math.abs(centres[k] - line) < Math.abs(centres[idx] - line)) idx = k
    // Continuous target between item centres so the glide never jumps.
    let target = centres[0]
    if (line <= centres[0]) target = centres[0]
    else if (line >= centres[centres.length - 1]) target = centres[centres.length - 1]
    else {
      for (let k = 0; k < centres.length - 1; k++) {
        if (line >= centres[k] && line <= centres[k + 1]) {
          const t = (line - centres[k]) / (centres[k + 1] - centres[k])
          target = centres[k] + (centres[k + 1] - centres[k]) * smoother(t)
        }
      }
    }
    const progress = clamp((line - centres[0]) / (centres[centres.length - 1] - centres[0]))
    jetRef.current?.update(target - host.top, progress, reduced ? 0 : dt, timeRef.current)
    if (idx !== benefitRef.current) {
      benefitRef.current = idx
      setActiveBenefit(idx)
    }
  })

  return (
    <section id="charter" className="charter" aria-labelledby="charter-title">
      <div className="film" ref={filmRef}>
        <div className="film-frame" ref={frameRef}>
          <div className="film-media" ref={mediaRef}>
            <LazyVideo className="film-video" src={FEATURE.src} poster={FEATURE.poster} />
          </div>
          <div className="film-grade" aria-hidden="true" />
          <div className={`film-copy ${shown ? 'is-shown' : ''}`}>
            <p className="eyebrow">Charter</p>
            <h2 id="charter-title" className="display">
              <span className="line"><span>The night sky,</span></span>
              <span className="line"><span><em>on your schedule.</em></span></span>
            </h2>
            <p className="film-lede">
              One call arranges the aircraft, the crew and every detail in between. Choose when you leave, and we will take care of the rest.
            </p>
            <button type="button" className="btn btn-solid" onClick={() => requestContact('Charter', reduced)}>
              Request a Flight
              <span className="arrow" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="benefits">
        <header className="benefits-head">
          <p className="eyebrow">Why charter with Noctis</p>
          <h3 className="display">Every detail, arranged before you arrive.</h3>
        </header>
        <div className="benefits-grid">
          <ol className="benefits-list" ref={listRef}>
            {BENEFITS.map((b, i) => (
              <li key={b.title} ref={(el) => (itemRefs.current[i] = el)} className={i === activeBenefit ? 'is-active' : ''}>
                <span className="b-num">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h4>{b.title}</h4>
                  <p>{b.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="benefits-jet" ref={jetHostRef} aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
