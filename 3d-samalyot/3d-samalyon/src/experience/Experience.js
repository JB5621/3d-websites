import * as THREE from 'three'
import { CloudField } from './CloudField.js'
import {
  STAGES,
  TRANSITIONS,
  easeInOut,
  responsiveFraming,
  stagePoint,
  transitionPoint,
} from './cameraPath.js'

import {
  FOG_COLOR,
  FOG_DENSITY,
  MOON_DIR,
  addEnvironmentMap,
  addLights,
  createSky,
  loadJet,
} from './environment.js'

const isCoarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

export class Experience {
  constructor(host, callbacks = {}) {
    this.host = host
    this.cb = callbacks
    this.stage = 0
    this.transition = null
    this.reducedMotion = false
    this.travel = 0
    this.speed = 24
    this.time = 0
    this.disposed = false
    this.view = { pos: [0, 0, 0], target: [0, 0, 0], fov: 34, shift: [0, 0] }

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 1.75))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.setClearColor(0x020304, 1)
    renderer.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(renderer.domElement)
    this.renderer = renderer

    renderer.domElement.addEventListener('webglcontextlost', this.onContextLost)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x020304)
    scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY)
    this.scene = scene

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 700)
    scene.add(this.camera)

    // Soft studio reflections so the black paint reads as glossy, kept low.
    this.envMap = addEnvironmentMap(renderer, scene)

    addLights(scene, this.camera)
    this.sky = createSky()
    scene.add(this.sky)

    this.clouds = new CloudField({
      count: isCoarse ? 420 : 720,
      moonDir: MOON_DIR,
      fogColor: FOG_COLOR,
      fogDensity: FOG_DENSITY,
    })
    scene.add(this.clouds.mesh)
    this.addStreaks()

    this.jet = new THREE.Group() // floating motion lives here
    scene.add(this.jet)
    this.focus = new THREE.Vector3()

    stagePoint(0, this.view)
    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)

    this.clock = new THREE.Clock()
    renderer.setAnimationLoop(this.tick)
    this.active = true
  }

  // ------------------------------------------------------------------ setup

  addStreaks() {
    // Fine moisture streaks rushing past sell speed without moving the jet.
    const n = isCoarse ? 140 : 240
    this.streakData = []
    let s = 99
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    while (this.streakData.length < n) {
      const x = (rnd() - 0.5) * 60
      const y = (rnd() - 0.5) * 22
      if (Math.abs(x) < 6.5 && Math.abs(y) < 3) continue
      this.streakData.push({ x, y, z: (rnd() - 0.5) * 140, b: 0.3 + rnd() * 0.7 })
    }
    const geo = new THREE.BufferGeometry()
    this.streakPos = new Float32Array(n * 6)
    this.streakCol = new Float32Array(n * 6)
    geo.setAttribute('position', new THREE.BufferAttribute(this.streakPos, 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('color', new THREE.BufferAttribute(this.streakCol, 3).setUsage(THREE.DynamicDrawUsage))
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: true,
    })
    this.streaks = new THREE.LineSegments(geo, mat)
    this.streaks.frustumCulled = false
    this.scene.add(this.streaks)
  }

  // ------------------------------------------------------------------ model

  async load() {
    let jet
    try {
      jet = await loadJet({
        anisotropy: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()),
        onProgress: (p) => this.cb.onProgress?.(Math.min(0.95, p * 0.95)),
      })
    } catch (err) {
      this.cb.onError?.(err)
      return
    }
    if (this.disposed) return
    this.jet.add(jet.group)
    this.strobe = jet.strobe

    this.cb.onProgress?.(0.97)
    try {
      await this.renderer.compileAsync(this.scene, this.camera)
    } catch {
      /* compileAsync is an optimisation only */
    }
    if (this.disposed) return
    this.renderer.render(this.scene, this.camera)
    this.cb.onProgress?.(1)
    this.ready = true
    this.cb.onReady?.()
  }

  // ------------------------------------------------------------------ control

  isBusy() {
    return !!this.transition || !this.ready
  }

  /** Request one stage forward (+1) or back (-1). Returns true if accepted. */
  go(dir) {
    if (this.isBusy()) return false
    const to = this.stage + dir
    if (to < 0 || to >= STAGES.length) return false
    const k = Math.min(this.stage, to) // forward transition index
    const duration = this.reducedMotion ? 0.9 : TRANSITIONS[k].duration
    this.transition = { from: this.stage, to, k, dir, t: 0, duration }
    this.cb.onTransitionStart?.({ from: this.stage, to, duration, reduced: this.reducedMotion })
    return true
  }

  /** Stop rendering while the hero is scrolled out of view. */
  setActive(on) {
    if (this.disposed || this.active === on) return
    this.active = on
    this.renderer.setAnimationLoop(on ? this.tick : null)
    if (on) this.clock.getDelta() // drop the paused interval
  }

  setReducedMotion(on) {
    this.reducedMotion = on
    this.streaks.visible = !on
  }

  // ------------------------------------------------------------------ frame

  resize() {
    const w = this.host.clientWidth || window.innerWidth
    const h = this.host.clientHeight || window.innerHeight
    this.width = w
    this.height = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
  }

  updateCamera(dt) {
    const tr = this.transition
    if (tr) {
      tr.t = Math.min(1, tr.t + dt / tr.duration)
      if (this.reducedMotion) {
        // Reduced motion: a quick dissolve through black with a cut at the
        // midpoint, instead of a sweeping camera move.
        const target = tr.t < 0.5 ? tr.from : tr.to
        stagePoint(target, this.view)
        this.cb.onDim?.(Math.sin(Math.PI * tr.t))
      } else {
        const e = easeInOut(tr.t)
        transitionPoint(tr.k, tr.dir > 0 ? e : 1 - e, this.view)
      }
      if (tr.t >= 1) {
        this.stage = tr.to
        this.transition = null
        stagePoint(this.stage, this.view)
        this.cb.onDim?.(0)
        this.cb.onSettle?.(this.stage)
      }
    }

    const { pos, target, fov, shift } = this.view
    const frame = responsiveFraming(fov, this.camera.aspect)
    const cam = this.camera
    // Very slow "breathing" drift so held shots never feel frozen.
    const b = this.reducedMotion ? 0 : 1
    const t = this.time
    const bx = Math.sin(t * 0.23) * 0.05 * b
    const by = Math.sin(t * 0.31 + 1.3) * 0.035 * b
    cam.position.set(
      target[0] + (pos[0] - target[0]) * frame.distance + bx,
      target[1] + (pos[1] - target[1]) * frame.distance + by,
      target[2] + (pos[2] - target[2]) * frame.distance,
    )
    this.focus.set(target[0], target[1], target[2])
    cam.up.set(0, 1, 0)
    cam.lookAt(this.focus) // no roll: the horizon stays level
    cam.fov = frame.fov
    // Lateral framing shift (disabled on portrait where captions go below).
    const sx = frame.portrait ? 0 : shift[0]
    const sy = frame.portrait ? 0.1 : shift[1]
    const w = this.width
    const h = this.height
    cam.setViewOffset(w, h, -sx * w, sy * h, w, h)
    cam.updateProjectionMatrix()
  }

  updateJet() {
    const t = this.time
    const m = this.reducedMotion ? 0.25 : 1
    const j = this.jet
    // Gentle float + barely perceptible high-frequency airframe vibration.
    j.position.set(
      Math.sin(t * 0.37) * 0.02 * m,
      (Math.sin(t * 0.52) * 0.045 + Math.sin(t * 1.21 + 0.7) * 0.012) * m +
        Math.sin(t * 31.0) * 0.0018 * m,
      0,
    )
    j.rotation.set(
      (Math.sin(t * 0.44 + 0.4) * 0.0035 + Math.sin(t * 27.0) * 0.0006) * m,
      Math.sin(t * 0.29) * 0.002 * m,
      (Math.sin(t * 0.33 + 2.0) * 0.006 + Math.sin(t * 23.0 + 1.0) * 0.0007) * m,
    )
    if (this.strobe) {
      const p = t % 1.5
      const on = p < 0.06 || (p > 0.16 && p < 0.22)
      this.strobe.material.opacity = on ? 1 : 0
    }
  }

  updateStreaks() {
    if (!this.streaks.visible) return
    const len = 0.6 + this.speed * 0.05
    const P = this.streakPos
    const C = this.streakCol
    const span = 140
    for (let i = 0; i < this.streakData.length; i++) {
      const s = this.streakData[i]
      let z = (s.z + this.travel * 1.0 + span / 2) % span
      if (z < 0) z += span
      z -= span / 2
      const fade = Math.min(1, (span / 2 - Math.abs(z)) / 25) * s.b * 0.13
      const k = i * 6
      P[k] = s.x
      P[k + 1] = s.y
      P[k + 2] = z
      P[k + 3] = s.x
      P[k + 4] = s.y
      P[k + 5] = z - len
      C[k] = C[k + 1] = C[k + 2] = fade
      C[k + 3] = C[k + 4] = C[k + 5] = 0
    }
    this.streaks.geometry.attributes.position.needsUpdate = true
    this.streaks.geometry.attributes.color.needsUpdate = true
  }

  tick = () => {
    if (this.disposed) return
    const dt = Math.min(this.clock.getDelta(), 1 / 20)
    this.time += dt
    const targetSpeed = this.reducedMotion ? 6 : 24
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * 1.5)
    this.travel += dt * this.speed

    this.updateJet()
    this.updateCamera(dt)
    this.camera.updateMatrixWorld()
    this.clouds.update(this.travel, this.camera, this.jet.position, this.focus)
    this.updateStreaks()
    this.renderer.render(this.scene, this.camera)
  }

  onContextLost = (e) => {
    e.preventDefault()
    this.cb.onError?.(new Error('The graphics context was lost. Please reload the page.'))
  }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    this.ro.disconnect()
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost)
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
      for (const m of mats) {
        for (const v of Object.values(m)) if (v && v.isTexture) v.dispose()
        m.dispose()
      }
    })
    this.clouds.dispose()
    this.envMap.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
