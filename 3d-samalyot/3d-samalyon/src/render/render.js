// Dev-only deterministic frame renderer driven by scripts/render-videos.mjs.
import * as THREE from 'three'
import { CloudField } from '../experience/CloudField.js'
import {
  FOG_COLOR,
  FOG_DENSITY,
  MOON_DIR,
  addEnvironmentMap,
  addLights,
  applyFinish,
  createSky,
  loadJet,
} from '../experience/environment.js'
import { SHOTS } from './shots.js'

const FPS = 30
const SPEED = 22

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
document.body.appendChild(renderer.domElement)

const scene = new THREE.Scene()
scene.background = new THREE.Color(0x020304)
scene.fog = new THREE.FogExp2(FOG_COLOR, FOG_DENSITY)
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 700)
scene.add(camera)
addEnvironmentMap(renderer, scene)
addLights(scene, camera)
scene.add(createSky())
const clouds = new CloudField({ count: 900, moonDir: MOON_DIR, fogColor: FOG_COLOR, fogDensity: FOG_DENSITY })
scene.add(clouds.mesh)
const holder = new THREE.Group()
scene.add(holder)
const focus = new THREE.Vector3()

const out = document.createElement('canvas')
const ctx = out.getContext('2d')

let jet = null
let shot = null

async function setup(id) {
  if (!jet) {
    jet = await loadJet({ anisotropy: 8 })
    holder.add(jet.group)
  }
  shot = SHOTS.find((x) => x.id === id)
  if (!shot) throw new Error('unknown shot ' + id)
  applyFinish(jet.model, shot.finish || 'obsidian')
  holder.visible = !shot.noJet
  renderer.setSize(shot.w, shot.h, false)
  camera.aspect = shot.w / shot.h
  out.width = shot.w
  out.height = shot.h
  await renderer.compileAsync(scene, camera)
  return { frames: shot.still ? 1 : Math.round(shot.T * FPS) }
}

function draw(t) {
  const T = shot.T
  const u = (t / T) * Math.PI * 2
  // Periodic float and airframe vibration (integer harmonics of the loop).
  const k = Math.max(1, Math.round(5 * T))
  holder.position.set(0.02 * Math.sin(u), 0.045 * Math.sin(u) + 0.012 * Math.sin(2 * u + 0.7) + 0.0018 * Math.sin(k * 6 * u), 0)
  holder.rotation.set(
    0.0035 * Math.sin(u + 0.4) + 0.0006 * Math.sin(k * 5 * u),
    0.002 * Math.sin(u),
    0.006 * Math.sin(u + 2.0) + 0.0007 * Math.sin(k * 4 * u + 1),
  )
  if (jet?.strobe) {
    const period = T / Math.max(1, Math.round(T / 1.5))
    const p = t % period
    jet.strobe.material.opacity = p < 0.06 || (p > 0.16 && p < 0.22) ? 1 : 0
  }
  const cam = shot.cam(u)
  camera.position.set(...cam.pos)
  focus.set(...cam.target)
  camera.up.set(0, 1, 0)
  camera.lookAt(focus)
  camera.fov = cam.fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  clouds.update(SPEED * t + 40, camera, holder.position, shot.noJet ? new THREE.Vector3(0, 0, -400) : focus)
  renderer.render(scene, camera)
}

/** Frame i of the loop. The first `fade` seconds are crossfaded with the
 *  frames just after the loop end, so the clip wraps without a seam. */
function frame(i) {
  const t = i / FPS
  const fade = shot.fade ?? 0.6
  ctx.globalAlpha = 1
  if (!shot.still && t < fade) {
    draw(t + shot.T)
    ctx.drawImage(renderer.domElement, 0, 0)
    draw(t)
    ctx.globalAlpha = t / fade
    ctx.drawImage(renderer.domElement, 0, 0)
  } else {
    draw(t)
    ctx.drawImage(renderer.domElement, 0, 0)
  }
  return out.toDataURL('image/jpeg', 0.94)
}

window.__render = { setup, frame, shots: SHOTS.map((x) => x.id) }
window.__renderReady = true
