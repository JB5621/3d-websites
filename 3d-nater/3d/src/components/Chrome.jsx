import { useEffect, useState } from 'react';
import { STAGE_COPY, STRUCTURE_LABELS } from '../content.js';

const pad = (n) => String(n).padStart(2, '0');

export function Mark({ className = '' }) {
  return (
    <svg className={`mark ${className}`} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="29" />
      <path d="M1.5 16h29M16 1.5v29" />
      <path className="mark-arc" d="M16 1.5A14.5 14.5 0 0 1 30.5 16" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <a className="wordmark" href="#top" data-cursor="link" aria-label="Forma Studio — home">
      <Mark />
      <span className="wm-name">Forma</span>
      <span className="wm-sub" aria-hidden="true">
        <span>Studio</span>
        <span>Visualization</span>
      </span>
    </a>
  );
}

const NAV = [
  { label: 'Structure', href: '#structure' },
  { label: 'Services', href: '#services' },
  { label: 'Process', href: '#inside' },
];

function RollText({ children }) {
  return (
    <span className="roll" data-text={children}>
      <span>{children}</span>
    </span>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <header className="topbar">
      <Wordmark />
      <div className="topbar-meta" aria-hidden="true">
        <span>Winter study</span>
        <i />
        <span>Pavilion on still water</span>
      </div>
      <nav className={`nav${open ? ' is-open' : ''}`} aria-label="Primary" onClick={() => setOpen(false)}>
        <ul>
          {NAV.map((n, i) => (
            <li key={n.label}>
              <a href={n.href} className="nav-link" data-cursor="link">
                <span className="nav-idx" aria-hidden="true">{pad(i + 1)}</span>
                <RollText>{n.label}</RollText>
              </a>
            </li>
          ))}
        </ul>
        <a href="#contact" className="nav-contact" data-cursor="link">
          <RollText>Contact</RollText>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 10L10 2M4 2h6v6" /></svg>
        </a>
      </nav>
      <button
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((v) => !v)}
        data-cursor="link"
      >
        <span />
        <span />
      </button>
    </header>
  );
}

export function ViewsPanel({ stage, busy, onSelect }) {
  return (
    <nav className="views" aria-label="Camera views" data-guide-avoid>
      <div className="views-head">
        <span>Views</span>
        <span className="views-count">
          <b>{pad(stage + 1)}</b>/{pad(STAGE_COPY.length)}
        </span>
      </div>
      <ol>
        {STAGE_COPY.map((s, i) => (
          <li key={s.view}>
            <button
              type="button"
              className={`view-item${i === stage ? ' is-active' : ''}${i === stage && busy ? ' is-moving' : ''}`}
              aria-current={i === stage ? 'step' : undefined}
              onClick={() => onSelect(i)}
              data-cursor="link"
            >
              <span className="vi-num">{pad(i + 1)}</span>
              <span className="vi-label">{s.view}</span>
              <span className="vi-diamond" aria-hidden="true" />
              <span className="vi-progress" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function InfoArea({ inspect, onInspect, feature, touch }) {
  const labels = [...STRUCTURE_LABELS, ...STRUCTURE_LABELS];
  return (
    <aside className="info" aria-label="Structure" data-guide-avoid>
      <div className="info-ruler" aria-hidden="true" />
      <div className="info-row">
        <button
          type="button"
          className={`inspect-btn${inspect ? ' is-on' : ''}`}
          aria-pressed={inspect}
          onClick={onInspect}
          data-cursor="link"
        >
          <span className="ib-icon" aria-hidden="true">
            <svg viewBox="0 0 22 22">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M11 0v6M11 16v6M0 11h6M16 11h6" />
            </svg>
          </span>
          <span className="ib-text">{inspect ? 'Close Inspection' : 'Explore the Structure'}</span>
        </button>
        <span className="info-meta" aria-live="polite">
          {inspect && feature ? `${feature.name} · EL +${feature.elevation} m` : inspect ? 'Inspection mode' : touch ? 'Tap the pavilion' : 'Hover the pavilion'}
        </span>
      </div>
      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {labels.map((l, i) => (
            <span key={i}>
              <i>{pad((i % STRUCTURE_LABELS.length) + 1)}</i>
              {l}
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}

export function Loader({ progress, done, error, onRetry }) {
  const pct = Math.round(progress * 100);
  const steps = ['Surveying the site', 'Raising the timber frame', 'Settling the snow', 'Calibrating winter light'];
  const step = steps[Math.min(steps.length - 1, Math.floor(progress * steps.length))];
  return (
    <div className={`loader${done ? ' is-done' : ''}`} role="status" aria-live="polite" aria-hidden={done || undefined}>
      <div className="loader-frame" aria-hidden="true">
        <i /><i /><i /><i />
      </div>
      <div className="loader-center">
        <Mark className="loader-mark" />
        <div className="loader-name">Forma</div>
        <div className="loader-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
        {error ? (
          <div className="loader-error">
            <span>The pavilion could not be loaded.</span>
            <button type="button" onClick={onRetry}>Retry</button>
          </div>
        ) : (
          <div className="loader-meta">
            <span>{step}</span>
            <span className="loader-pct">{pad(pct)}%</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function Readout({ expRef, quality }) {
  const [txt, setTxt] = useState('AZ 038° · EL 09° · R 25.0');
  useEffect(() => {
    const id = setInterval(() => {
      const e = expRef.current;
      if (!e) return;
      const r = e.rig;
      const az = ((Math.round(r.az + e.par.x * 4.2) % 360) + 360) % 360;
      setTxt(`AZ ${String(az).padStart(3, '0')}° · EL ${pad(Math.max(0, Math.round(r.el)))}° · R ${r.r.toFixed(1)}`);
    }, 120);
    return () => clearInterval(id);
  }, [expRef]);
  return (
    <div className="readout" aria-hidden="true">
      <span>{txt}</span>
      {quality && <span className="readout-q">Render · {quality}</span>}
    </div>
  );
}
