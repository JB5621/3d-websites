import { useEffect, useRef } from 'react';

const GESTURE_GAP = 200; // ms of silence that can end a wheel gesture (incl. trackpad momentum)
const LONG_GAP = 600; // ms of silence that always ends one
const TRIGGER = 28; // accumulated px needed to count as a deliberate scroll
const SWIPE = 42; // px for a touch swipe

/**
 * One deliberate gesture -> one stage step.
 * Trackpad momentum is treated as part of the gesture that caused it, so it
 * can never skip a stage; a genuinely new flick during a decaying tail is
 * recognised by a sharp rise in delta.
 *
 * The hero only owns input while it is active (page scrolled to the top).
 * Elsewhere the page scrolls natively. When the page returns to the top, the
 * gesture that brought it there is swallowed so it cannot also move the camera.
 */
export function useStageInput({ enabled, step, jump, getBusy, count, isActive, isLocked }) {
  const cfg = useRef({ step, jump, getBusy, enabled, count, isActive, isLocked });
  useEffect(() => {
    cfg.current = { step, jump, getBusy, enabled, count, isActive, isLocked };
  });

  useEffect(() => {
    const g = { last: 0, acc: 0, consumed: false, dir: 0, recent: [], wasActive: true };

    const onWheel = (e) => {
      if (e.ctrlKey) return; // pinch-zoom
      const c = cfg.current;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      // event timestamps survive main-thread jank better than handling time
      const now = e.timeStamp || performance.now();
      const dir = Math.sign(dy);
      const mag = Math.abs(dy);

      // during an eased hand-off, and for the rest of the gesture that caused
      // it, the page does not scroll on its own — momentum can't overshoot
      if (c.isLocked()) {
        e.preventDefault();
        g.handoff = true;
        g.handoffLast = now;
        g.handoffMag = mag;
        return;
      }
      if (g.handoff) {
        const hgap = now - g.handoffLast;
        const rising = mag > Math.max(14, g.handoffMag * 2.2);
        if (hgap < GESTURE_GAP && !rising) {
          e.preventDefault();
          g.handoffLast = now;
          g.handoffMag = mag;
          return;
        }
        g.handoff = false;
      }
      if (!c.enabled) { e.preventDefault(); return; }
      if (Math.abs(dy) < Math.abs(e.deltaX)) return;

      if (!c.isActive()) { g.wasActive = false; return; } // native page scroll
      e.preventDefault();
      if (!g.wasActive) {
        // just arrived back at the hero: this gesture belongs to the page scroll
        g.wasActive = true;
        g.consumed = true;
        g.acc = 0;
        g.dir = dir;
        g.recent = [mag];
        g.last = now;
        return;
      }
      const gap = now - g.last;
      g.last = now;

      const avg = g.recent.length ? g.recent.reduce((a, b) => a + b, 0) / g.recent.length : 0;
      const lastMag = g.recent.length ? g.recent[g.recent.length - 1] : 0;
      // a sharp rise in delta after the consumed gesture = the user flicked again
      const freshImpulse = g.consumed && g.recent.length >= 4 && mag > Math.max(14, avg * 2.4);
      // a short pause only starts a new gesture if the delta rises again;
      // a momentum tail that merely stutters keeps decaying
      const paused =
        gap > LONG_GAP || (gap > GESTURE_GAP && (!g.consumed || mag > Math.max(8, lastMag * 1.5)));
      const reversed = dir !== 0 && dir !== g.dir && mag > 6;

      if (paused || reversed || freshImpulse) {
        g.consumed = false;
        g.acc = 0;
        g.dir = dir;
        g.recent = [];
      }
      g.recent.push(mag);
      if (g.recent.length > 6) g.recent.shift();
      // input that arrives mid-move belongs to that move: swallow the rest of it
      if (c.getBusy()) { g.consumed = true; g.acc = 0; return; }
      if (g.consumed) return;
      g.acc += dy;
      if (Math.abs(g.acc) >= TRIGGER) {
        g.consumed = true;
        g.acc = 0;
        c.step(dir);
      }
    };

    let touch = null;
    const onTouchStart = (e) => {
      const c = cfg.current;
      // touches that begin while the page is scrolled belong to the page
      if (e.touches.length !== 1 || !c.isActive() || c.isLocked()) { touch = null; return; }
      const t = e.touches[0];
      touch = { x: t.clientX, y: t.clientY, done: false };
    };
    const onTouchMove = (e) => {
      if (cfg.current.isLocked()) { e.preventDefault(); return; }
      if (!touch) return;
      const t = e.touches[0];
      const dy = touch.y - t.clientY;
      const dx = touch.x - t.clientX;
      if (Math.abs(dy) > Math.abs(dx)) e.preventDefault();
      const c = cfg.current;
      if (touch.done || !c.enabled || c.getBusy()) return;
      if (Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx) * 1.2) {
        touch.done = true;
        c.step(Math.sign(dy));
      }
    };
    const onTouchEnd = () => { touch = null; };

    const onKey = (e) => {
      const c = cfg.current;
      if (!c.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      const navKey = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key);
      if (c.isLocked()) { if (navKey) e.preventDefault(); return; }
      if (!c.isActive()) return; // native keyboard scrolling in the page
      const onControl = tag === 'BUTTON' || tag === 'A';
      let handled = true;
      switch (e.key) {
        case 'ArrowDown':
        case 'PageDown':
          if (!c.getBusy()) c.step(1);
          break;
        case 'ArrowUp':
        case 'PageUp':
          if (!c.getBusy()) c.step(-1);
          break;
        case ' ':
          if (onControl) { handled = false; break; }
          if (!c.getBusy()) c.step(e.shiftKey ? -1 : 1);
          break;
        case 'Home':
          if (!c.getBusy()) c.jump(0);
          break;
        case 'End':
          if (!c.getBusy()) c.jump(c.count - 1);
          break;
        default:
          if (/^[1-9]$/.test(e.key) && +e.key <= c.count) {
            if (!c.getBusy()) c.jump(+e.key - 1);
          } else handled = false;
      }
      if (handled) e.preventDefault();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, []);
}
