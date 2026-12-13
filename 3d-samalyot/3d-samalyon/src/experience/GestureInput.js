// One deliberate gesture -> one stage change.
//
// Wheel events are grouped into "streams": a stream starts after a quiet gap
// and lasts as long as events keep arriving (trackpad inertia included). Each
// stream can trigger at most one transition. A stream that begins while a
// transition is running is discarded entirely, so leftover momentum can never
// skip ahead after the camera settles. A fresh gesture is required.

const GAP_MS = 240 // silence that ends a wheel stream
const THRESHOLD = 14 // px of accumulated delta before a stream counts as intent
const SETTLE_MS = 180 // extra calm time after a transition before accepting input
const SWIPE_MIN = 42 // px for a touch swipe

export class GestureInput {
  constructor(el, { onGesture, isBusy, getSettledAt, canRelease = () => false, onRelease = () => {} }) {
    this.el = el
    this.onGesture = onGesture
    this.canRelease = canRelease
    this.onRelease = onRelease
    this.isBusy = isBusy
    this.getSettledAt = getSettledAt
    this.lastWheel = 0
    this.stream = { consumed: false, acc: 0, peak: 0, recent: [], native: false }
    this.touch = null

    el.addEventListener('wheel', this.onWheel, { passive: false })
    el.addEventListener('touchstart', this.onTouchStart, { passive: true })
    el.addEventListener('touchmove', this.onTouchMove, { passive: false })
    el.addEventListener('touchend', this.onTouchEnd, { passive: true })
    window.addEventListener('keydown', this.onKey)
  }

  blocked(now) {
    return this.isBusy() || now - this.getSettledAt() < SETTLE_MS
  }

  /** True when the page has been scrolled away from the hero. */
  pageScrolled() {
    return window.scrollY > 2
  }

  onWheel = (e) => {
    const now = performance.now()
    let d = e.deltaY
    if (e.deltaMode === 1) d *= 16
    else if (e.deltaMode === 2) d *= window.innerHeight
    const gap = now - this.lastWheel
    this.lastWheel = now
    const s = this.stream

    if (gap > GAP_MS) {
      s.consumed = false
      s.native = false
      s.acc = 0
      s.recent.length = 0
    }
    // Page is scrolled (or this stream already handed over): native scrolling.
    // The stream is marked consumed, so inertia that carries the page back to
    // the top can never also reverse a hero stage: that needs a new gesture.
    if (this.pageScrolled() || s.native) {
      s.native = true
      s.consumed = true
      return
    }
    e.preventDefault()

    if (gap > GAP_MS) {
      // Final stage + forward gesture: release into the page.
      if (d > 0 && this.canRelease() && !this.blocked(now)) {
        // Not prevented: the browser scrolls the page natively, inertia included.
        s.consumed = true
        s.native = true
        return
      }
      if (this.blocked(now)) {
        s.consumed = true // started mid-transition: ignore until it fully stops
        return
      }
    } else if (s.consumed) {
      // Same stream as an earlier trigger (or discarded). A user may begin a
      // genuinely new swipe while inertia is still decaying; detect that as a
      // sharp rise above the decaying tail, but only once the camera is calm.
      const avg = s.recent.length ? s.recent.reduce((a, b) => a + b, 0) / s.recent.length : 0
      const mag = Math.abs(d)
      s.recent.push(mag)
      if (s.recent.length > 6) s.recent.shift()
      if (!this.blocked(now) && s.recent.length >= 6 && mag > 30 && mag > avg * 3) {
        s.consumed = false
        s.acc = 0
      } else {
        return
      }
    }

    if (this.blocked(now)) {
      s.consumed = true
      return
    }
    s.acc += d
    if (Math.abs(s.acc) >= THRESHOLD) {
      s.consumed = true
      s.recent.length = 0
      this.onGesture(s.acc > 0 ? 1 : -1, 'wheel')
    }
  }

  onTouchStart = (e) => {
    if (e.touches.length !== 1) {
      this.touch = null
      return
    }
    const t = e.touches[0]
    this.touch = { x: t.clientX, y: t.clientY, time: performance.now() }
  }

  onTouchMove = (e) => {
    // Stop the browser from scrolling / pull-to-refresh inside the hero, but
    // let the page scroll normally once it has moved past the hero.
    if (this.touch && e.cancelable && !this.pageScrolled()) e.preventDefault()
  }

  onTouchEnd = (e) => {
    const start = this.touch
    this.touch = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = start.y - t.clientY // swipe up = forward
    if (Math.abs(dy) < SWIPE_MIN || Math.abs(dy) < Math.abs(dx) * 1.2) return
    if (this.pageScrolled() || this.blocked(performance.now())) return
    if (dy > 0 && this.canRelease()) return this.onRelease()
    this.onGesture(dy > 0 ? 1 : -1, 'touch')
  }

  onKey = (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    const tag = e.target?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
    const onControl = tag === 'BUTTON' || tag === 'A'
    let dir = 0
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === 'ArrowRight') dir = 1
    else if (e.key === ' ' && !onControl) dir = e.shiftKey ? -1 : 1
    else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') dir = -1
    if (!dir) return
    // Keyboard paging belongs to the page once it is scrolled past the hero.
    if (this.pageScrolled()) return
    e.preventDefault()
    if (this.blocked(performance.now())) return
    if (dir > 0 && this.canRelease()) return this.onRelease()
    this.onGesture(dir, 'key')
  }

  dispose() {
    this.el.removeEventListener('wheel', this.onWheel)
    this.el.removeEventListener('touchstart', this.onTouchStart)
    this.el.removeEventListener('touchmove', this.onTouchMove)
    this.el.removeEventListener('touchend', this.onTouchEnd)
    window.removeEventListener('keydown', this.onKey)
  }
}
