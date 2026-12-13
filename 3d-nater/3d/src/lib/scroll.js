// Eased programmatic scrolling. While it runs, hero stage input is locked so
// a hand-off between the hero and the page is never interrupted half-way.
let active = null;

export const isAutoScrolling = () => !!active;

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function scrollToY(y, { duration = 1150, onDone } = {}) {
  const startY = window.scrollY;
  const target = Math.max(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
  if (active) cancelAnimationFrame(active.raf);
  if (prefersReducedMotion() || Math.abs(target - startY) < 2) {
    window.scrollTo(0, target);
    active = null;
    onDone?.();
    return;
  }
  const t0 = performance.now();
  const dur = Math.min(1600, Math.max(600, duration * Math.min(1.6, Math.abs(target - startY) / window.innerHeight)));
  active = { raf: 0 };
  const step = (now) => {
    const t = Math.min(1, (now - t0) / dur);
    window.scrollTo(0, startY + (target - startY) * ease(t));
    if (t < 1) active.raf = requestAnimationFrame(step);
    else {
      active = null;
      onDone?.();
    }
  };
  active.raf = requestAnimationFrame(step);
}

export function scrollToElement(el, opts) {
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY;
  scrollToY(y, opts);
}
