// The supplied GLB seen from above, gliding beside the charter benefits list.
import * as THREE from 'three'
import { addEnvironmentMap, loadJet } from './environment.js'

const FOV = 20

export class TopDownJet {
  constructor(host) {
    this.host = host
    this.targetPx = 0
    this.y = null
    this.vel = 0
    this.progress = 0
    this.disposed = false

    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    r.outputColorSpace = THREE.SRGBColorSpace
    r.toneMapping = THREE.ACESFilmicToneMapping
    r.toneMappingExposure = 1.1
    r.setClearColor(0x000000, 0)
    r.domElement.setAttribute('aria-hidden', 'true')
    host.appendChild(r.domElement)
    this.renderer = r

    this.scene = new THREE.Scene()
    this.env = addEnvironmentMap(r, this.scene, 0.4)
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 2000)
    this.camera.up.set(0, 0, -1) // -Z is "up" on screen

    this.key = new THREE.DirectionalLight(0xffe2bd, 2.6) // warm amber key
    this.rim = new THREE.DirectionalLight(0x9fb4d0, 1.8)
    this.rim.position.set(-6, 8, -10)
    this.scene.add(this.key, this.rim, new THREE.HemisphereLight(0x223042, 0x050608, 0.6))

    // Soft shadow cast onto an imagined cloud deck below.
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    grd.addColorStop(0, 'rgba(0,0,0,0.55)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
    const tex = new THREE.CanvasTexture(c)
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    )
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.scale.set(9, 11, 1)
    this.scene.add(this.shadow)

    this.pivot = new THREE.Group()
    this.scene.add(this.pivot)

    this.resize()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)

    loadJet({ navLights: true, anisotropy: 4 })
      .then((jet) => {
        if (this.disposed) return
        jet.group.rotation.y = Math.PI // nose points down the page, the way it glides
        this.pivot.add(jet.group)
        this.strobe = jet.strobe
        this.render()
      })
      .catch(() => {})
  }

  resize() {
    const w = this.host.clientWidth
    const h = this.host.clientHeight
    if (!w || !h) return
    this.w = w
    this.h = h
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Jet length on screen: up to 75% of the column width.
    const jetPx = Math.min(w * 0.78, 300)
    this.unitsPerPx = 10 / jetPx
    this.dist = (h * this.unitsPerPx) / (2 * Math.tan((FOV / 2) * (Math.PI / 180)))
    this.camera.updateProjectionMatrix()
  }

  /** targetPx: desired jet centre measured from the top of the host. */
  update(targetPx, progress, dt, time) {
    if (!this.w) return
    this.progress = progress
    if (this.y === null || dt === 0) this.y = targetPx
    const prev = this.y
    this.y += (targetPx - this.y) * Math.min(1, dt * 3.2)
    const v = dt > 0 ? (this.y - prev) / dt : 0
    this.vel += (v - this.vel) * Math.min(1, dt * 4)

    const z = (this.y - this.h / 2) * this.unitsPerPx
    const p = this.pivot
    p.position.set(0, 0, z)
    // Gentle bank and pitch from the glide speed, plus a slow float.
    p.rotation.z = THREE.MathUtils.clamp(this.vel * 0.0012, -0.22, 0.22) + Math.sin(time * 0.6) * 0.03
    p.rotation.x = Math.sin(time * 0.45) * 0.025
    p.rotation.y = Math.sin(time * 0.3) * 0.02

    // Perspective drifts slightly with scroll; the light swings across the wings.
    const cam = this.camera
    cam.position.set((progress - 0.5) * this.dist * 0.12, this.dist, z * 0.15)
    cam.lookAt(0, 0, z * 0.15)
    const a = THREE.MathUtils.lerp(-1.1, 1.1, progress)
    this.key.position.set(Math.sin(a) * 10, 12, Math.cos(a) * 6 + z)
    this.key.target.position.set(0, 0, z)
    this.key.target.updateMatrixWorld()
    this.key.intensity = 2.2 + Math.sin(progress * Math.PI) * 0.9

    this.shadow.position.set(-Math.sin(a) * 1.6, -4, z + 1.2)
    if (this.strobe) {
      const s = time % 1.5
      this.strobe.material.opacity = s < 0.06 || (s > 0.16 && s < 0.22) ? 1 : 0
    }
    this.render()
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.disposed = true
    this.ro.disconnect()
    this.scene.traverse((o) => {
      o.geometry?.dispose()
      const m = o.material
      if (m) {
        for (const v of Object.values(m)) if (v && v.isTexture) v.dispose()
        m.dispose()
      }
    })
    this.env.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
