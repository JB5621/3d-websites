// Camera stages and curved transitions.
//
// Jet space: the aircraft is normalised to 10 units long, centred on the
// origin, nose pointing toward -Z, Y up. The camera always stays on the jet's
// left (-X) side until the final orbit swings around the tail.

const DEG = Math.PI / 180

// shift: framing offset as a fraction of the viewport (x > 0 moves the jet
// right, y > 0 moves it up) so captions never sit on top of the aircraft.
export const STAGES = [
  { id: 'hero', pos: [-8.6, 0.6, -12.4], target: [0.3, 0.05, -0.2], fov: 34, shift: [0.075, 0.03] },
  { id: 'profile', pos: [-18.5, 1.0, 0.6], target: [0, 0.05, 0.4], fov: 32, shift: [0, 0.07] },
  { id: 'above', pos: [-10.2, 10.6, -5.8], target: [0, -0.45, 0.5], fov: 34, shift: [0.11, 0.0] },
  { id: 'cockpit', pos: [-3.7, 1.15, -8.1], target: [-0.1, -0.1, -3.0], fov: 34, shift: [0.08, 0.02] },
  { id: 'engine', pos: [-5.3, 1.45, -1.5], target: [-1.0, -0.2, 1.6], fov: 40, shift: [-0.1, -0.02] },
  { id: 'departure', pos: [9.6, 3.3, 18.8], target: [0, 0.2, -1.6], fov: 36, shift: [0.1, 0.03] },
]

// Transition k goes from stage k to stage k+1. Reverse playback walks the same
// curve backwards so "up" is an exact mirror of "down".
//   bulge: extra orbit radius at mid-flight (pull back)
//   lift:  extra height at mid-flight (positive = arc over, negative = dip)
export const TRANSITIONS = [
  { duration: 2.8, bulge: 4.5, lift: 1.4 }, // pull back, arc into side profile
  { duration: 2.6, bulge: 2.0, lift: 2.2 }, // rise into elevated three-quarter
  { duration: 2.7, bulge: 1.2, lift: -0.4 }, // sweep down to cockpit
  { duration: 2.5, bulge: 0.7, lift: 0.5 }, // glide along fuselage to engine
  { duration: 3.0, bulge: 3.2, lift: 2.6 }, // orbit the tail, pull out wide
]

export const STAGE_COUNT = STAGES.length - 1 // five transitions

export function easeInOut(t) {
  // Smoother than cubic at both ends: quintic smootherstep.
  t = Math.min(1, Math.max(0, t))
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function toSpherical([x, y, z]) {
  const r = Math.hypot(x, y, z)
  return { r, theta: Math.atan2(x, z), phi: Math.asin(y / r) }
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function lerpAngle(a, b, t) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

/**
 * Point on forward transition k at eased progress e (0..1).
 * Writes into out = { pos:[x,y,z], target:[x,y,z], fov, shift:[x,y] }.
 */
export function transitionPoint(k, e, out) {
  const a = STAGES[k]
  const b = STAGES[k + 1]
  const tr = TRANSITIONS[k]
  const sa = toSpherical(a.pos)
  const sb = toSpherical(b.pos)
  const arc = Math.sin(Math.PI * e)

  const r = lerp(sa.r, sb.r, e) + tr.bulge * arc
  const theta = lerpAngle(sa.theta, sb.theta, e)
  const phi = lerp(sa.phi, sb.phi, e)
  const cp = Math.cos(phi)
  out.pos[0] = r * cp * Math.sin(theta)
  out.pos[1] = r * Math.sin(phi) + tr.lift * arc
  out.pos[2] = r * cp * Math.cos(theta)

  // The look target leads slightly so the camera "turns into" the move.
  const et = easeInOut(Math.min(1, e * 1.08))
  for (let i = 0; i < 3; i++) out.target[i] = lerp(a.target[i], b.target[i], et)
  out.fov = lerp(a.fov, b.fov, e)
  out.shift[0] = lerp(a.shift[0], b.shift[0], e)
  out.shift[1] = lerp(a.shift[1], b.shift[1], e)
  return out
}

export function stagePoint(i, out) {
  const s = STAGES[i]
  for (let j = 0; j < 3; j++) {
    out.pos[j] = s.pos[j]
    out.target[j] = s.target[j]
  }
  out.fov = s.fov
  out.shift[0] = s.shift[0]
  out.shift[1] = s.shift[1]
  return out
}

/**
 * Responsive framing. Stages are authored for a 16:9 viewport. On narrower
 * screens we widen the vertical FOV up to a cap, then dolly back for the rest
 * so the aircraft keeps fitting horizontally.
 */
export function responsiveFraming(fov, aspect) {
  const design = 16 / 9
  if (aspect >= design) return { fov, distance: 1, portrait: false }
  const halfH = Math.atan(Math.tan((fov / 2) * DEG) * design) * 0.9 // allow slight crop
  const needed = (2 * Math.atan(Math.tan(halfH) / aspect)) / DEG
  const maxFov = 50
  const f = Math.min(needed, maxFov)
  const distance = Math.max(1, Math.tan((needed / 2) * DEG) / Math.tan((f / 2) * DEG))
  return { fov: f, distance, portrait: aspect < 0.9 }
}
