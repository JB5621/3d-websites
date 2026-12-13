import { useEffect, useRef, useState } from 'react'
import { useSite } from '../site/useSite.js'

/**
 * Muted inline loop with a poster. The file is only requested when the video
 * nears the viewport, and it plays only while visible and `active`. With
 * reduced motion it stays on its poster unless `controls` is set.
 */
export function LazyVideo({ src, poster, active = true, className = '', controls = false, label }) {
  const ref = useRef(null)
  const { reduced } = useSite()
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    const nearIo = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px' })
    const visIo = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 })
    nearIo.observe(el)
    visIo.observe(el)
    return () => {
      nearIo.disconnect()
      visIo.disconnect()
    }
  }, [])

  useEffect(() => {
    const v = ref.current
    if (!v || !near) return
    if (visible && active && (!reduced || controls)) {
      const p = v.play()
      if (p) p.catch(() => {})
    } else {
      v.pause()
    }
  }, [near, visible, active, reduced, controls])

  return (
    <video
      ref={ref}
      className={className}
      src={near ? src : undefined}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      controls={controls}
      disablePictureInPicture
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      tabIndex={controls ? 0 : -1}
    />
  )
}
