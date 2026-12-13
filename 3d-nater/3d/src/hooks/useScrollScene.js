import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/scroll.js';

/**
 * Drives a pinned, scroll-linked sequence.
 * - progress: 0 when the pin's top reaches `startAt` of the viewport,
 *   1 when the pin has scrolled through (its height minus one viewport).
 * - pointer: normalised -1..1 inside the element, eased.
 * The callback runs every animation frame while the section is near view,
 * and only then — off-screen sections cost nothing.
 */
export function useScrollScene(pinRef, onFrame, { startAt = 0.6, smooth = 0.14 } = {}) {
  const cb = useRef(onFrame);
  useEffect(() => {
    cb.current = onFrame;
  });

  useEffect(() => {
    const el = pinRef.current;
    if (!el) return undefined;
    const s = { p: 0, target: 0, px: 0, py: 0, tx: 0, ty: 0, raf: 0, visible: false, first: true };

    const measure = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const travel = Math.max(1, r.height - vh + vh * startAt);
      s.target = Math.min(1, Math.max(0, (vh * startAt - r.top) / travel));
    };
    const onPointer = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      s.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      s.ty = Math.max(-1, Math.min(1, ((e.clientY - Math.max(r.top, 0)) / Math.min(r.height, window.innerHeight)) * 2 - 1));
    };

    const loop = () => {
      s.raf = requestAnimationFrame(loop);
      measure();
      const reduce = prefersReducedMotion();
      const k = reduce || s.first ? 1 : smooth;
      s.first = false;
      s.p += (s.target - s.p) * k;
      if (Math.abs(s.target - s.p) < 0.0004) s.p = s.target;
      const pk = reduce ? 1 : 0.06;
      s.px += ((reduce ? 0 : s.tx) - s.px) * pk;
      s.py += ((reduce ? 0 : s.ty) - s.py) * pk;
      cb.current(s.p, s.px, s.py);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        s.visible = entry.isIntersecting;
        cancelAnimationFrame(s.raf);
        if (s.visible) {
          s.first = true;
          s.raf = requestAnimationFrame(loop);
        } else {
          // settle to the exact end state when leaving, so reversing is clean
          measure();
          s.p = s.target;
          cb.current(s.p, 0, 0);
        }
      },
      { rootMargin: '25% 0px 25% 0px' },
    );
    io.observe(el);
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(s.raf);
      window.removeEventListener('pointermove', onPointer);
    };
  }, [pinRef, startAt, smooth]);
}

/** Adds `is-in` to the element once it enters the viewport (for one-shot reveals). */
export function useInView(ref, { threshold = 0.25, once = true } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('is-in');
          if (once) io.disconnect();
        } else if (!once) el.classList.remove('is-in');
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, once]);
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const range = (p, a, b) => clamp01((p - a) / (b - a));
