// Keep the scroll sequence bounded when resizing or scrolling past the scene.
export function showcaseFrame(top, height, viewportHeight, paused = false) {
  const progress = paused ? 1 : Math.max(0, Math.min(1, (72 - top) / Math.max(1, height - viewportHeight + 72)))
  const opening = Math.max(0, Math.min(1, (progress - 0.12) / 0.66))
  const eased = opening * opening * (3 - 2 * opening)
  return {
    progress,
    turn: -32 + progress * 44,
    lid: -113 + eased * 104,
    tilt: 18 - progress * 12,
    chapter: Math.min(2, Math.floor(progress * 3)),
  }
}
