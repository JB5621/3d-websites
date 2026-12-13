// Shot list for the offline video renderer. Jet space: 10 units long, nose
// toward -Z, left wing toward -X, Y up. Camera motion is a function of the loop
// phase u (0..2π) so the first and last frames match.

const s = Math.sin
const c = Math.cos

export const SHOTS = [
  // ---- Aircraft reel (16:10)
  {
    id: 'aircraft-obsidian', w: 1120, h: 700, T: 3, finish: 'obsidian',
    cam: (u) => ({ pos: [-8.6 + 0.35 * s(u), 0.8 + 0.12 * c(u), -11.6], target: [0.3, 0, 0], fov: 30 }),
  },
  {
    id: 'aircraft-pearl', w: 1120, h: 700, T: 3, finish: 'pearl',
    cam: (u) => ({ pos: [-17, 1.1 + 0.18 * s(u), 0.6 + 0.7 * s(u)], target: [0, 0, 0.4 + 0.5 * s(u)], fov: 30 }),
  },
  {
    id: 'aircraft-silver', w: 1120, h: 700, T: 3, finish: 'silver',
    cam: (u) => ({ pos: [-9.6 + 0.4 * s(u), 9.6, -6 + 0.45 * c(u)], target: [0, -0.4, 0.4], fov: 34 }),
  },
  {
    id: 'aircraft-navy', w: 1120, h: 700, T: 3, finish: 'navy',
    cam: (u) => ({ pos: [8 + 0.4 * s(u), 3.0 + 0.1 * c(u), 15.5], target: [0, 0.2, -1], fov: 32 }),
  },
  {
    id: 'aircraft-bronze', w: 1120, h: 700, T: 3, finish: 'bronze',
    cam: (u) => ({ pos: [-6.6 + 0.2 * c(u), -2.6 + 0.15 * s(u), -11], target: [0, 0.2, 0], fov: 32 }),
  },

  // ---- Ownership carousel (3:4 portrait details)
  {
    id: 'own-cockpit', w: 720, h: 960, T: 3, finish: 'pearl',
    cam: (u) => ({ pos: [-3.3 + 0.15 * s(u), 0.95, -7.5], target: [-0.1, 0.0, -3.4], fov: 32 }),
  },
  {
    id: 'own-engine', w: 720, h: 960, T: 3, finish: 'bronze',
    cam: (u) => ({ pos: [-4.1, 1.0 + 0.1 * s(u), 0.1 + 0.2 * s(u)], target: [-0.85, -0.25, 2.0], fov: 36 }),
  },
  {
    id: 'own-cabin', w: 720, h: 960, T: 3, finish: 'navy',
    cam: (u) => ({ pos: [-6.2, 0.9, -4.6 + 0.3 * s(u)], target: [0, 0.1, -1.2 + 0.3 * s(u)], fov: 26 }),
  },
  {
    id: 'own-tail', w: 720, h: 960, T: 3, finish: 'silver',
    cam: (u) => ({ pos: [-5.0, 2.6, 7.6 + 0.25 * s(u)], target: [0, 0.8, 4.0], fov: 34 }),
  },
  {
    id: 'own-nose', w: 720, h: 960, T: 3, finish: 'obsidian',
    cam: (u) => ({ pos: [-1.3 + 0.25 * s(u), 0.6, -12], target: [0, 0, 0], fov: 28 }),
  },
  {
    id: 'own-planform', w: 720, h: 960, T: 3, finish: 'pearl',
    cam: (u) => ({ pos: [-0.6 + 0.2 * s(u), 15, 3], target: [0, 0, 0.3], fov: 42 }),
  },

  // ---- Charter feature loop (16:9, 8 s)
  {
    id: 'charter-feature', w: 1600, h: 900, T: 8, fade: 1.2, finish: 'obsidian',
    cam: (u) => ({
      pos: [-9.6 + 1.1 * s(u), 1.0 + 0.35 * s(u + 1.1), -9.2 + 1.3 * c(u)],
      target: [0.6 + 0.3 * s(u), 0, 0.2],
      fov: 30,
    }),
  },

  // ---- Contact background still (no aircraft)
  {
    id: 'contact-clouds', w: 1920, h: 1080, T: 1, still: true, noJet: true,
    cam: () => ({ pos: [0, 3, 30], target: [0, -7, -60], fov: 50 }),
  },
]
