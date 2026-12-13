import { useEffect, useMemo, useRef, useState } from 'react';
import ScanHeadline from './ScanHeadline.jsx';
import { PROCESS } from '../content.js';
import { LAYERS, MARKERS, MARKERS_FROM, PLAN, VIEWBOX } from './planData.js';
import { useInView, useScrollScene, range } from '../hooks/useScrollScene.js';
import { scrollToY } from '../lib/scroll.js';
import { audio } from '../audio/AudioEngine.js';

const pad = (n) => String(n).padStart(2, '0');
// where each process step's layers begin (scroll targets for the step buttons)
const STEP_AT = [0.0, 0.3, 0.55, 0.68];

export default function InsideSection() {
  const pin = useRef(null);
  const svg = useRef(null);
  const stage = useRef(null);
  const copy = useRef(null);
  useInView(copy, { threshold: 0.3 });
  const nodes = useRef([]);
  const [step, setStep] = useState(-1);
  const [markersOn, setMarkersOn] = useState(false);
  const [openNote, setOpenNote] = useState(null);
  const stepRef = useRef(-1);
  const markRef = useRef(false);

  // index elements within each layer once, so each can be timed individually
  const plan = useMemo(() => {
    const counts = {};
    return PLAN.map((e) => {
      counts[e.layer] = (counts[e.layer] || 0) + 1;
      return { ...e, i: counts[e.layer] - 1 };
    }).map((e) => ({ ...e, n: counts[e.layer] }));
  }, []);

  useEffect(() => {
    nodes.current = [...svg.current.querySelectorAll('[data-layer]')].map((el) => ({
      el,
      layer: +el.dataset.layer,
      i: +el.dataset.i,
      n: +el.dataset.n,
      kind: el.dataset.kind,
      last: -1,
    }));
  }, []);

  useScrollScene(pin, (p, px, py) => {
    const layerP = LAYERS.map((L) => range(p, L.from, L.to));
    for (const nd of nodes.current) {
      const lp = layerP[nd.layer];
      // stagger elements within a layer so the drawing genuinely builds piece by piece
      const start = (nd.i / Math.max(1, nd.n)) * 0.55;
      const t = Math.min(1, Math.max(0, (lp - start) / 0.45));
      const q = Math.round(t * 500) / 500;
      if (q === nd.last) continue;
      nd.last = q;
      if (nd.kind === 'path') {
        nd.el.style.strokeDashoffset = (1 - q).toFixed(3);
        nd.el.style.opacity = Math.min(1, q * 4).toFixed(3);
      } else nd.el.style.opacity = q.toFixed(3);
    }
    const vars = { '--px': px.toFixed(4), '--py': py.toFixed(4), '--plan-p': p.toFixed(4) };
    for (const k in vars) stage.current?.style.setProperty(k, vars[k]);

    let s = -1;
    for (let k = 0; k < STEP_AT.length; k++) if (p >= STEP_AT[k] + 0.005) s = k;
    if (p <= 0.005) s = -1;
    if (s !== stepRef.current) {
      stepRef.current = s;
      setStep(s);
    }
    const m = p >= MARKERS_FROM;
    if (m !== markRef.current) {
      markRef.current = m;
      setMarkersOn(m);
      if (!m) setOpenNote(null);
    }
  }, { startAt: 0.15 });

  const goToStep = (k) => {
    const el = pin.current;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    const travel = r.height - vh + vh * 0.15;
    const y = window.scrollY + r.top - vh * 0.15 + (STEP_AT[k] + 0.04) * travel;
    scrollToY(y, { duration: 900 });
  };

  const layerInfo = LAYERS.filter((L) => L.step === Math.max(0, step)).map((L) => L.label).join(' · ');

  return (
    <section className="inside" id="inside" aria-labelledby="inside-title" tabIndex={-1}>
      <div className="in-pin" ref={pin}>
        <div className="in-sticky">
          <div className="in-copy" ref={copy}>
            <p className="eyebrow"><span>03</span><i />Inside the design</p>
            <ScanHeadline as="h2" id="inside-title" className="sec-headline sec-headline--sm" text="A plan that *builds* [itself]." />
            <ol className="steps" aria-label="Process">
              {PROCESS.map((s, k) => (
                <li key={s.title} className={`step${k === step ? ' is-active' : ''}${k < step ? ' is-done' : ''}`}>
                  <button
                    type="button"
                    className="step-head"
                    onClick={() => goToStep(k)}
                    aria-current={k === step ? 'step' : undefined}
                    data-cursor="link"
                    onPointerEnter={() => audio.tick()}
                  >
                    <span className="step-num">{pad(k + 1)}</span>
                    <span className="step-title">{s.title}</span>
                    <span className="step-rule" aria-hidden="true" />
                  </button>
                  <p className="step-body">{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="in-layer" aria-live="polite">
              <span>Drawing</span> {step < 0 ? 'Awaiting first line' : layerInfo}
            </p>
          </div>

          <div className="in-stage" ref={stage}>
            <div className="in-plan">
              <svg
                ref={svg}
                className="plan"
                viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
                role="img"
                aria-labelledby="plan-title plan-desc"
              >
                <title id="plan-title">Forma Pavilion — conceptual plan</title>
                <desc id="plan-desc">
                  A 24 metre square pavilion divided into four studios by two crossing stone spines, with a quarter-arc
                  glass gallery and an open winter garden in the north-east, an atelier, a screening room and a lounge
                  with a hearth.
                </desc>
                <defs>
                  <radialGradient id="g-warm">
                    <stop offset="0" stopColor="#ffb06a" stopOpacity="0.5" />
                    <stop offset="1" stopColor="#ffb06a" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="g-sky" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#8fe6ff" stopOpacity="0.16" />
                    <stop offset="1" stopColor="#8fe6ff" stopOpacity="0.05" />
                  </linearGradient>
                </defs>
                {plan.map((e, k) => {
                  const common = { 'data-layer': e.layer, 'data-i': e.i, 'data-n': e.n, 'data-kind': e.kind, className: e.cls };
                  if (e.kind === 'text') {
                    return (
                      <text key={k} {...common} x={e.x} y={e.y} transform={e.transform} textAnchor={e.textAnchor || 'middle'} style={{ opacity: 0 }}>
                        {e.t}
                      </text>
                    );
                  }
                  if (e.kind === 'fill') return <path key={k} {...common} d={e.d} style={{ opacity: 0 }} />;
                  return <path key={k} {...common} d={e.d} pathLength="1" style={{ strokeDashoffset: 1, opacity: 0 }} />;
                })}
              </svg>

              <div className={`markers${markersOn ? ' is-on' : ''}`}>
                {MARKERS.map((m, k) => {
                  const left = ((m.x - VIEWBOX.x) / VIEWBOX.w) * 100;
                  const top = ((m.y - VIEWBOX.y) / VIEWBOX.h) * 100;
                  const open = openNote === m.id;
                  return (
                    <div
                      key={m.id}
                      className={`marker${open ? ' is-open' : ''}${left > 60 ? ' is-left' : ''}`}
                      style={{ left: `${left}%`, top: `${top}%`, '--k': k }}
                      onPointerEnter={() => { setOpenNote(m.id); audio.cue(); }}
                      onPointerLeave={() => setOpenNote((v) => (v === m.id ? null : v))}
                    >
                      <button
                        type="button"
                        className="marker-btn"
                        aria-expanded={open}
                        aria-controls={`note-${m.id}`}
                        tabIndex={markersOn ? 0 : -1}
                        onFocus={() => { setOpenNote(m.id); audio.tick(); }}
                        onBlur={() => setOpenNote((v) => (v === m.id ? null : v))}
                        onClick={() => setOpenNote((v) => (v === m.id ? null : m.id))}
                        data-cursor="inspect"
                        data-cursor-label={m.title}
                      >
                        <span className="sr-only">{m.title}</span>
                        <span aria-hidden="true">{pad(k + 1)}</span>
                      </button>
                      <div className="marker-note" id={`note-${m.id}`} role="note">
                        <strong>{m.title}</strong>
                        <p>{m.note}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="in-progress" aria-hidden="true">
              {LAYERS.map((L) => (
                <span key={L.key} style={{ '--from': L.from, '--to': L.to }}><i /></span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
