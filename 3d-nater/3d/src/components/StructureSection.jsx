import { useRef } from 'react';
import ScanHeadline from './ScanHeadline.jsx';
import { SERVICES } from '../content.js';
import { useInView, useScrollScene, range } from '../hooks/useScrollScene.js';
import { audio } from '../audio/AudioEngine.js';

const pad = (n) => String(n).padStart(2, '0');

// Reveal layers, bottom to top. All four are renders of the same scene from
// the same camera (tools/pavilion), so they register exactly.
const LAYERS = [
  { key: 'outline', label: 'Line', from: 0.0, to: 0.34 },
  { key: 'materials', label: 'Material', from: 0.16, to: 0.54 },
  { key: 'lighting', label: 'Light', from: 0.36, to: 0.74 },
  { key: 'finished', label: 'Atmosphere', from: 0.56, to: 0.94 },
];

// Annotation anchors projected from the 3D scene (percent of image); labels
// sit in the sky and on the water so they never cover the architecture.
const NOTES = [
  { id: 'sky', x: 67.65, y: 39.6, lx: 58, ly: 15, label: 'Cross skylight', sub: 'Raised clerestory · 1.9 m' },
  { id: 'arc', x: 44.72, y: 52.97, lx: 6, ly: 21, label: 'Quarter-arc roof', sub: 'R 13.5 m · glulam ring' },
  { id: 'fins', x: 20.45, y: 49.03, lx: 5, ly: 86, label: 'Timber fins', sub: '1.2 m rhythm' },
  { id: 'garden', x: 43.11, y: 68.11, lx: 54, ly: 89, label: 'Winter garden', sub: 'Open to the sky' },
];

const srcSet = (k) => `/images/pavilion-${k}-900.webp 900w, /images/pavilion-${k}-1600.webp 1600w`;

export default function StructureSection() {
  const pin = useRef(null);
  const visual = useRef(null);
  const copy = useRef(null);
  const phaseRef = useRef({ idx: -1 });
  useInView(copy, { threshold: 0.2 });

  useScrollScene(pin, (p, px, py) => {
    const v = visual.current;
    if (!v) return;
    let lead = 0;
    LAYERS.forEach((L, i) => {
      const b = range(p, L.from, L.to);
      v.style.setProperty(`--b${i}`, `${(b * 112 - 6).toFixed(2)}%`);
      v.style.setProperty(`--s${i}`, b > 0.001 && b < 0.999 ? '1' : '0');
      if (b > 0.001) lead = i;
    });
    const total = range(p, 0, 0.94);
    v.style.setProperty('--px', px.toFixed(4));
    v.style.setProperty('--py', py.toFixed(4));
    v.style.setProperty('--outline-p', range(p, 0.02, 0.34).toFixed(3));
    if (phaseRef.current.idx !== lead || phaseRef.current.pct !== Math.round(total * 100)) {
      phaseRef.current = { idx: lead, pct: Math.round(total * 100) };
      const el = v.querySelector('.sv-phase');
      if (el) {
        el.querySelector('b').textContent = pad(lead + 1);
        el.querySelector('em').textContent = LAYERS[lead].label;
        el.querySelector('span').textContent = `${pad(phaseRef.current.pct)}%`;
      }
    }
  }, { startAt: 0.22 });

  return (
    <section className="structure" id="structure" aria-labelledby="structure-title">
      <div className="sv-pin" ref={pin}>
        <div className="sv-sticky">
          <figure
            className="sv-visual"
            ref={visual}
            data-cursor="inspect"
            data-cursor-label="Structure → Atmosphere"
            aria-label="The Forma Pavilion, revealed from line drawing to finished winter scene as you scroll."
          >
            <div className="sv-stack">
              {LAYERS.map((L, i) => (
                <img
                  key={L.key}
                  className={`sv-layer sv-${L.key}`}
                  style={{ '--i': i }}
                  srcSet={srcSet(L.key)}
                  sizes="(max-width: 900px) 92vw, 48vw"
                  src={`/images/pavilion-${L.key}-900.webp`}
                  width="1600"
                  height="2000"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ))}
              {LAYERS.map((L, i) => (
                <div key={L.key} className={`sv-scan sv-scan-${i}`} style={{ '--i': i }} aria-hidden="true">
                  <span>{pad(i + 1)} · {L.label}</span>
                </div>
              ))}
              <svg className="sv-notes" viewBox="0 0 1600 2000" aria-hidden="true">
                {NOTES.map((n) => {
                  const x = n.x * 16, y = n.y * 20;
                  const lx = n.lx * 16, ly = n.ly * 20;
                  const w = Math.max(n.label.length * 20.5, n.sub.length * 16.5) + 10;
                  const uy = ly + 16; // underline under the label
                  const end = Math.abs(x - lx) < Math.abs(x - (lx + w)) ? lx : lx + w;
                  return (
                    <g key={n.id} className="sv-note" style={{ '--ny': Math.max(n.y, n.ly) / 100 }}>
                      <path className="sv-note-line" pathLength="1" d={`M${x} ${y}L${end} ${uy}H${end === lx ? lx + w : lx}`} />
                      <rect className="sv-note-dot" x={x - 9} y={y - 9} width="18" height="18" transform={`rotate(45 ${x} ${y})`} />
                      <text className="sv-note-label" x={lx} y={ly}>{n.label}</text>
                      <text className="sv-note-sub" x={lx} y={uy + 42}>{n.sub}</text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <i className="sv-corner tl" /><i className="sv-corner tr" /><i className="sv-corner bl" /><i className="sv-corner br" />
            <figcaption className="sv-phase" aria-hidden="true">
              Phase <b>01</b> <em>Line</em> <span>00%</span>
            </figcaption>
            <div className="sv-meta" aria-hidden="true">Forma Pavilion · concept study · 24 × 24 m</div>
          </figure>
        </div>
      </div>

      <div className="sv-copy" ref={copy}>
        <div className="sv-copy-inner">
          <p className="eyebrow"><span>02</span><i />From structure to atmosphere</p>
          <ScanHeadline as="h2" id="structure-title" className="sec-headline" text="We draw it, then we *let it* [snow]." />
          <p className="sv-lede">
            Forma is an architectural visualization studio. Every image begins as a precise drawing and is built up
            — material by material, light by light — until a building reads as a place you could stand in.
          </p>
          <ol className="services" id="services" aria-label="Services" tabIndex={-1}>
            {SERVICES.map((s, i) => (
              <li key={s.title} className="service" style={{ '--i': i }} onPointerEnter={() => audio.tick()}>
                <span className="svc-num">{pad(i + 1)}</span>
                <div className="svc-body">
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                  <ul className="svc-tags">
                    {s.tags.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                </div>
                <i className="svc-bracket" aria-hidden="true" />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
