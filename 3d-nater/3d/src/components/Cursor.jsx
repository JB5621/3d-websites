import { useEffect, useRef } from 'react';

/**
 * Architectural inspection cursor: a precise dot, a lagging ring with
 * crosshair ticks, and a contextual label. Modes come from [data-cursor]
 * on hovered elements, or from the 3D hover (building feature).
 */
export default function Cursor({ featureRef, enabled }) {
  const root = useRef(null);
  const ring = useRef(null);
  const dot = useRef(null);
  const label = useRef(null);
  const coords = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    const s = { x: innerWidth / 2, y: innerHeight / 2, rx: innerWidth / 2, ry: innerHeight / 2, mode: '', el: null, down: false, visible: false, lastLabel: '' };
    let raf;

    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      s.x = e.clientX;
      s.y = e.clientY;
      s.el = e.target instanceof Element ? e.target.closest('[data-cursor]') : null;
      s.overCanvas = e.target?.tagName === 'CANVAS';
      if (!s.visible) {
        s.visible = true;
        s.rx = s.x;
        s.ry = s.y;
        root.current.classList.add('is-visible');
      }
    };
    const onLeave = () => {
      s.visible = false;
      root.current?.classList.remove('is-visible');
    };
    const onDown = () => { s.down = true; root.current?.classList.add('is-down'); };
    const onUp = () => { s.down = false; root.current?.classList.remove('is-down'); };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const r = root.current;
      if (!r) return;
      const k = 0.2;
      s.rx += (s.x - s.rx) * k;
      s.ry += (s.y - s.ry) * k;
      dot.current.style.transform = `translate3d(${s.x}px, ${s.y}px, 0)`;
      ring.current.style.transform = `translate3d(${s.rx}px, ${s.ry}px, 0)`;
      label.current.style.transform = `translate3d(${s.rx}px, ${s.ry}px, 0)`;

      let mode = 'default';
      let text = '';
      const f = featureRef.current;
      if (s.el) {
        mode = s.el.dataset.cursor;
        text = s.el.dataset.cursorLabel || (mode === 'scan' ? 'Scan' : '');
        if (mode === 'inspect' && text) text = `Inspect · ${text}`;
        if (s.el.disabled) mode = 'disabled';
      } else if (s.overCanvas && f) {
        mode = 'inspect';
        text = `Inspect · ${f.name}`;
      }
      if (mode !== s.mode) {
        r.dataset.mode = mode;
        s.mode = mode;
      }
      if (text !== s.lastLabel) {
        label.current.firstChild.textContent = text;
        s.lastLabel = text;
      }
      if (mode === 'default' || mode === 'inspect') {
        coords.current.textContent = `${String(Math.round(s.x)).padStart(4, '0')} · ${String(Math.round(s.y)).padStart(4, '0')}`;
      }
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
    document.documentElement.classList.add('has-cursor');
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      document.documentElement.classList.remove('has-cursor');
    };
  }, [enabled, featureRef]);

  if (!enabled) return null;
  return (
    <div className="cursor" ref={root} data-mode="default" aria-hidden="true">
      <div className="c-ring" ref={ring}>
        <span className="c-circle" />
        <span className="c-ticks" />
        <span className="c-brackets" />
      </div>
      <div className="c-dot" ref={dot} />
      <div className="c-label" ref={label}>
        <span />
        <em ref={coords} />
      </div>
    </div>
  );
}
