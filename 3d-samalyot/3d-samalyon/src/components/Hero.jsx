import { useEffect, useRef, useState } from 'react'
import { Experience } from '../experience/Experience.js'
import { GestureInput } from '../experience/GestureInput.js'
import { useSite } from '../site/useSite.js'
import { scrollToSection } from '../site/scroll.js'
import { SoundToggle } from './SoundToggle.jsx'

const CAPTIONS = [
  null,
  { n: '01', title: 'Silhouette', body: 'One unbroken line from nose to tail, shaped to move through the night quietly.', side: 'left' },
  { n: '02', title: 'The Wing', body: 'A swept wing made for long, smooth flights at high altitude.', side: 'left' },
  { n: '03', title: 'Flight Deck', body: 'Wide panoramic glass up front. Behind it, a cabin that stays quiet.', side: 'left' },
  { n: '04', title: 'Power', body: 'Twin turbofans mounted at the tail, kept well behind the cabin.', side: 'right' },
  { n: '05', title: 'Departure', body: 'Wherever the night leads.', side: 'left', cta: true },
]

const LAST_STAGE = 5

export default function Hero() {
  const { audio, reduced, setReduced } = useSite()
  const hostRef = useRef(null)
  const heroRef = useRef(null)
  const dimRef = useRef(null)
  const expRef = useRef(null)
  const audioRef = useRef(audio)
  useEffect(() => {
    audioRef.current = audio
  }, [audio])
  const settledAtRef = useRef(0)
  const stageRef = useRef(0)
  const reducedRef = useRef(reduced)

  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(null)
  const [stage, setStage] = useState(0)
  const [moving, setMoving] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let exp
    try {
      exp = new Experience(hostRef.current, {
        onProgress: setProgress,
        onReady: () => setReady(true),
        onError: (e) => setError(e?.message || 'The aircraft could not be loaded.'),
        onTransitionStart: ({ to, duration }) => {
          setMoving(true)
          setStage(to)
          audioRef.current?.whoosh(duration, to > exp.stage ? 1 : -1)
        },
        onSettle: (s) => {
          settledAtRef.current = performance.now()
          stageRef.current = s
          setStage(s)
          setMoving(false)
        },
        onDim: (v) => {
          if (dimRef.current) dimRef.current.style.opacity = String(v)
        },
      })
    } catch (e) {
      queueMicrotask(() => setError('This browser could not start WebGL, which the 3D experience needs.'))
      console.error(e)
      return
    }
    expRef.current = exp
    exp.setReducedMotion(reducedRef.current)
    exp.load()

    const hero = heroRef.current
    const input = new GestureInput(hero, {
      onGesture: (dir) => exp.go(dir),
      isBusy: () => exp.isBusy(),
      getSettledAt: () => settledAtRef.current,
      // After the final camera stage a forward gesture hands over to the page.
      canRelease: () => stageRef.current === LAST_STAGE && !exp.isBusy(),
      onRelease: () => scrollToSection('aircraft', reducedRef.current),
    })

    // Pause rendering while the hero is off-screen.
    const io = new IntersectionObserver(([e]) => exp.setActive(e.isIntersecting), { threshold: 0 })
    io.observe(hero)
    const onScroll = () => setScrolled(window.scrollY > 2)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      input.dispose()
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
      exp.dispose()
      expRef.current = null
    }
  }, [])

  useEffect(() => {
    reducedRef.current = reduced
    expRef.current?.setReducedMotion(reduced)
  }, [reduced])

  const explore = () => expRef.current?.go(1)
  const restart = () => expRef.current?.go(-1)

  const caption = CAPTIONS[stage]
  const showCaption = caption && !moving

  return (
    <section
      id="top"
      tabIndex={-1}
      ref={heroRef}
      className={`hero ${ready ? 'is-ready' : ''} ${scrolled ? 'is-scrolled' : ''}`}
      data-stage={stage}
      data-busy={moving ? 'true' : 'false'}
      aria-label="Noctis private jet: interactive 3D flight"
      aria-roledescription="interactive tour"
    >
      <div ref={hostRef} className="stage-canvas" />
      <div className="vignette" aria-hidden="true" />
      <div ref={dimRef} className="dim" aria-hidden="true" />

      <header className="nav">
        <a className="brand" href="#top" aria-label="Noctis home">
          <span className="brand-mark" aria-hidden="true" />
          NOCTIS
        </a>
        <nav className="nav-links" aria-label="Primary">
          <a href="#aircraft">Aircraft</a>
          <a href="#charter">Charter</a>
          <a href="#ownership">Ownership</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="nav-tools">
          <SoundToggle />
          <button
            type="button"
            className={`tool motion ${reduced ? 'on' : ''}`}
            onClick={() => setReduced((r) => !r)}
            aria-pressed={reduced}
            title="Reduce motion"
          >
            <span className="tool-label">{reduced ? 'Reduced motion' : 'Full motion'}</span>
          </button>
          <a className="nav-cta" href="#contact">Book a flight</a>
        </div>
      </header>

      <section className={`intro ${stage === 0 && !moving ? 'visible' : ''}`} aria-hidden={stage !== 0}>
        <p className="eyebrow">Private Aviation</p>
        <h1>
          Fly through <em>the night</em>
          <br />
          like no one else.
        </h1>
        <p className="lede">A private jet built for quiet, long flights after dark.</p>
        <button type="button" className="explore" onClick={explore} disabled={!ready || moving}>
          Explore the Jet
          <span className="arrow" aria-hidden="true" />
        </button>
      </section>

      <div className="captions" aria-live="polite">
        {CAPTIONS.map(
          (c, i) =>
            c && (
              <article
                key={c.n}
                className={`caption ${c.side} ${showCaption && stage === i ? 'visible' : ''}`}
                aria-hidden={!(showCaption && stage === i)}
              >
                <span className="cap-n">{c.n} / 05</span>
                <h2>{c.title}</h2>
                <p>{c.body}</p>
                {c.cta && (
                  <div className="cap-actions">
                    <a className="cap-cta" href="#contact">Book a flight</a>
                    <button type="button" className="cap-back" onClick={restart}>
                      Back
                    </button>
                  </div>
                )}
              </article>
            ),
        )}
      </div>

      <ol className="progress" aria-label="Tour progress">
        {[1, 2, 3, 4, 5].map((i) => (
          <li
            key={i}
            className={`${stage >= i ? 'done' : ''} ${stage === i ? 'current' : ''}`}
            aria-current={stage === i ? 'step' : undefined}
          >
            <span className="sr-only">Step {i} of 5</span>
          </li>
        ))}
      </ol>

      <div className={`hint ${(stage === 0 || stage === LAST_STAGE) && ready && !moving ? 'visible' : ''}`} aria-hidden="true">
        <span className="hint-line" />
        {stage === LAST_STAGE ? 'Keep scrolling to continue' : 'Scroll, swipe or use the arrow keys'}
      </div>

      <p className="credit">
        Aircraft model:{' '}
        <a
          href="https://sketchfab.com/3d-models/uploads-files-2139909-private-jet-black-8d1f499483104ad4835a12db470f85f7"
          target="_blank"
          rel="noreferrer"
        >
          pmglobalmarketinginfo1
        </a>{' '}
        · <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>

      <div className={`loader ${ready ? 'done' : ''}`} role="status" aria-live="polite">
        <div className="loader-inner">
          <span className="loader-brand">NOCTIS</span>
          {error ? (
            <p className="loader-error">{error}</p>
          ) : (
            <>
              <div className="loader-track">
                <div className="loader-fill" style={{ transform: `scaleX(${progress})` }} />
              </div>
              <span className="loader-pct">Preparing your flight · {Math.round(progress * 100)}%</span>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
