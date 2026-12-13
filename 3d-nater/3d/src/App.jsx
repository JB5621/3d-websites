import { useCallback, useEffect, useRef, useState } from 'react';
import { STAGE_COPY } from './content.js';
import { useStageInput } from './hooks/useStageInput.js';
import StageCopy from './components/StageCopy.jsx';
import Cursor from './components/Cursor.jsx';
import { Header, ViewsPanel, InfoArea, Loader, Readout } from './components/Chrome.jsx';
import StructureSection from './components/StructureSection.jsx';
import InsideSection from './components/InsideSection.jsx';
import Footer from './components/Footer.jsx';
import SoundToggle from './components/SoundToggle.jsx';
import { audio } from './audio/AudioEngine.js';
import { isAutoScrolling, scrollToElement, scrollToY } from './lib/scroll.js';

const MODEL_URL = '/models/pagoda.glb'; // original asset, 4096² texture
const MODEL_LITE_URL = '/models/pagoda-lite.glb'; // same geometry, 2048² texture
const COUNT = STAGE_COPY.length;

const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export default function App() {
  const heroRef = useRef(null);
  const canvasRef = useRef(null);
  const guidesRef = useRef(null);
  const expRef = useRef(null);
  const busyRef = useRef(false);
  const featureRef = useRef(null);

  const [progress, setProgress] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [inspect, setInspect] = useState(false);
  const [guideFeature, setGuideFeature] = useState(null);
  const [quality, setQuality] = useState('');
  const [cursorOn, setCursorOn] = useState(finePointer);
  const [announce, setAnnounce] = useState('');

  /* ---------- 3D experience lifecycle ---------- */
  useEffect(() => {
    let exp = null;
    let cancelled = false;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const applyMotion = () => {
      exp?.setReducedMotion(mq.matches);
      document.documentElement.classList.toggle('reduce-motion', mq.matches);
    };
    applyMotion();
    mq.addEventListener('change', applyMotion);
    const onResize = () => exp?.resize();
    window.addEventListener('resize', onResize);

    (async () => {
      const started = performance.now();
      // three.js is code-split so the loader paints before the 3D bundle arrives
      const { Experience } = await import('./three/Experience.js');
      if (cancelled) return;
      try {
        exp = new Experience({
          canvas: canvasRef.current,
          guides: guidesRef.current,
          callbacks: {
            onProgress: (p) => setProgress((v) => Math.max(v, p)),
            onHover: (f) => {
              // one delicate cue when inspection starts or moves to another tier
              if (f && f !== featureRef.current) audio.cue();
              featureRef.current = f;
            },
            onGuideFeature: (f) => setGuideFeature(f),
            onTransitionEnd: () => {
              busyRef.current = false;
              setBusy(false);
            },
          },
        });
      } catch {
        setError('webgl');
        return;
      }
      expRef.current = exp;
      setQuality(exp.tier.name);
      applyMotion();
      if (import.meta.env.DEV) window.__exp = exp;

      const smallTouch = window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
      const url = exp.tier.name === 'low' || smallTouch ? MODEL_LITE_URL : MODEL_URL;
      await exp.load(url);
      await document.fonts?.ready;
      await new Promise((r) => setTimeout(r, Math.max(0, 900 - (performance.now() - started))));
      if (cancelled) return;
      setRevealed(true);
      exp.intro();
      if (import.meta.env.DEV) window.__ready = true;
    })().catch((e) => {
      console.error(e);
      if (!cancelled) setError('load');
    });

    return () => {
      cancelled = true;
      mq.removeEventListener('change', applyMotion);
      window.removeEventListener('resize', onResize);
      exp?.dispose();
      expRef.current = null;
    };
  }, [attempt]);

  /* ---------- custom cursor follows the actual input device ---------- */
  useEffect(() => {
    const onPointer = (e) => {
      if (e.pointerType === 'mouse') setCursorOn(true);
      else if (e.pointerType === 'touch') setCursorOn(false);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  /* ---------- pointer: parallax + building hover ---------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    let tap = null;
    const onMove = (e) => {
      const exp = expRef.current;
      if (!exp) return;
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        exp.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
        exp.setHoverPointer(e.clientX, e.clientY, e.target === canvas);
      }
    };
    const onLeave = () => {
      const exp = expRef.current;
      if (!exp) return;
      exp.setPointer(0, 0);
      exp.setHoverPointer(0, 0, false);
    };
    // touch: tap the building to inspect, tap elsewhere to dismiss
    const onDown = (e) => {
      if (e.pointerType !== 'touch') return;
      tap = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onUp = (e) => {
      if (e.pointerType !== 'touch' || !tap) return;
      const moved = Math.hypot(e.clientX - tap.x, e.clientY - tap.y);
      if (moved < 10 && performance.now() - tap.t < 450) {
        expRef.current?.setHoverPointer(e.clientX, e.clientY, e.target === canvas);
      }
      tap = null;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  /* ---------- stage control ---------- */
  const jump = useCallback((i) => {
    const exp = expRef.current;
    if (!exp || !exp.ready || busyRef.current) return;
    if (i < 0 || i >= COUNT || i === exp.stage) return;
    busyRef.current = true;
    setBusy(true);
    exp.goTo(i);
    audio.whoosh(exp.reducedMotion ? 0.6 : 1.4); // exactly once per camera movement
    setStage(i);
    setAnnounce(`View ${i + 1} of ${COUNT}: ${STAGE_COPY[i].label}`);
  }, []);

  // after the fifth view, the next downward gesture flows into the page
  const exitHero = useCallback(() => {
    scrollToElement(document.getElementById('structure'), { duration: 1250 });
  }, []);

  const step = useCallback((dir) => {
    const exp = expRef.current;
    if (!exp) return;
    if (dir > 0 && exp.stage === COUNT - 1 && !busyRef.current) exitHero();
    else jump(exp.stage + dir);
  }, [jump, exitHero]);

  useStageInput({
    enabled: revealed && !error,
    step,
    jump,
    getBusy: () => busyRef.current,
    count: COUNT,
    isActive: () => window.scrollY <= 2,
    isLocked: isAutoScrolling,
  });

  /* ---------- page: scroll lock while loading, hero fade + pause off-screen ---------- */
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('is-locked', !revealed);
  }, [revealed]);
  useEffect(() => {
    const hero = heroRef.current;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const out = Math.min(1, window.scrollY / window.innerHeight);
        hero.style.setProperty('--hero-out', out.toFixed(4));
        document.documentElement.classList.toggle('is-scrolled', window.scrollY > 2);
      });
    };
    const io = new IntersectionObserver(([e]) => expRef.current?.setVisible(e.isIntersecting), { rootMargin: '0px 0px -2px 0px' });
    io.observe(hero);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  /* ---------- in-page navigation (eased, focus moves to the target) ---------- */
  useEffect(() => {
    const onClick = (e) => {
      const a = e.target instanceof Element ? e.target.closest('a[href^="#"]') : null;
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const id = a.getAttribute('href').slice(1);
      const el = id === 'top' ? heroRef.current : document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      audio.tick();
      const done = () => {
        const focusEl = id === 'top' ? document.getElementById('stage-headline') : el;
        if (focusEl && !focusEl.hasAttribute('tabindex')) focusEl.setAttribute('tabindex', '-1');
        focusEl?.focus({ preventScroll: true });
      };
      if (id === 'top') scrollToY(0, { onDone: done });
      else scrollToElement(el, { onDone: done });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  /* ---------- inspection ---------- */
  const toggleInspect = useCallback(() => {
    setInspect((v) => {
      expRef.current?.setInspect(!v);
      return !v;
    });
  }, []);
  useEffect(() => {
    if (!inspect) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setInspect(false);
        expRef.current?.setInspect(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspect]);

  const retry = () => {
    setError(null);
    setProgress(0);
    setAttempt((a) => a + 1);
  };

  return (
    <>
      <section
        ref={heroRef}
        className={`hero stage-${stage}${revealed ? ' is-revealed' : ''}${inspect ? ' is-inspecting' : ''}`}
        id="top"
        aria-label="Forma Studio — interactive pavilion views"
      >
        <canvas ref={canvasRef} className="scene" aria-hidden="true" />
        <svg ref={guidesRef} className="guides-layer" aria-hidden="true" />

        <div className="frame" aria-hidden="true">
          <i className="fc tl" /><i className="fc tr" /><i className="fc bl" /><i className="fc br" />
          <span className="frame-rule" />
        </div>

        <div className="ui">
          <Header />
          <div className="hero-main" data-guide-avoid>
            <p className="sr-only">
              Forma Studio — architectural visualization. An interactive winter study of a pavilion on still water in
              five camera views. Use the scroll wheel, swipe, arrow keys or the Views list to move between views; after
              the fifth view, scrolling continues into the page.
            </p>
            <StageCopy stage={stage} onNext={() => step(1)} onPrev={() => step(-1)} />
          </div>
          <ViewsPanel stage={stage} busy={busy} onSelect={jump} />
          <InfoArea inspect={inspect} onInspect={toggleInspect} feature={guideFeature} touch={!cursorOn} />
          <div className="corner-br">
            <div className="scroll-hint" aria-hidden="true">
              <span className="sh-line"><i /></span>
              <span>{stage < COUNT - 1 ? 'Scroll to continue' : 'Scroll to explore the studio'}</span>
            </div>
            <Readout expRef={expRef} quality={quality} />
          </div>
        </div>
        <div className="sr-only" aria-live="polite">{announce}</div>
      </section>

      <main id="content">
        <StructureSection />
        <InsideSection />
      </main>
      <Footer />

      <SoundToggle className="sound-fixed" />
      <Loader progress={progress} done={revealed} error={error} onRetry={retry} />
      <Cursor featureRef={featureRef} enabled={cursorOn} />
    </>
  );
}
