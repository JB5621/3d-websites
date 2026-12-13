import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Calls fn(rect, viewportHeight, dt) every animation frame while the element
 * is on (or near) the screen, and not at all otherwise.
 */
export function useSectionFrame(ref, fn, margin = '20%') {
  const fnRef = useRef(fn)
  useLayoutEffect(() => {
    fnRef.current = fn
  })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let raf = 0
    let last = 0
    const loop = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      fnRef.current(el.getBoundingClientRect(), window.innerHeight, dt)
      raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(
      ([e]) => {
        cancelAnimationFrame(raf)
        last = 0
        if (e.isIntersecting) raf = requestAnimationFrame(loop)
        else fnRef.current(el.getBoundingClientRect(), window.innerHeight, 0)
      },
      { rootMargin: `${margin} 0px ${margin} 0px` },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [ref, margin])
}

/** Pointer handlers that write --rx/--ry/--mx/--my on the element for CSS tilt. */
export function tiltHandlers(max = 6, enabled = true) {
  return {
    onPointerMove: (e) => {
      if (!enabled || e.pointerType === 'touch') return
      const el = e.currentTarget
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      el.style.setProperty('--ry', `${(x - 0.5) * 2 * max}deg`)
      el.style.setProperty('--rx', `${(0.5 - y) * 2 * max}deg`)
      el.style.setProperty('--mx', `${x * 100}%`)
      el.style.setProperty('--my', `${y * 100}%`)
    },
    onPointerLeave: (e) => {
      const el = e.currentTarget
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    },
  }
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smoother = (t) => {
  t = clamp(t)
  return t * t * t * (t * (t * 6 - 15) + 10)
}
