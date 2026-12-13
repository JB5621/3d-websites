// Shared scene pieces: the hero, the top-down charter jet and the offline
// video renderer all use the same aircraft, lights and night sky.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export const MODEL_URL = `${import.meta.env.BASE_URL}models/jet.glb`
export const JET_LENGTH = 10
export const FOG_COLOR = new THREE.Color(0x05070a)
export const FOG_DENSITY = 0.0115
// Key light / moon: ahead of the aircraft, upper left.
export const MOON_DIR = new THREE.Vector3(-0.42, 0.34, -0.84).normalize()

export function addEnvironmentMap(renderer, scene, intensity = 0.32) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04).texture
  room.dispose?.()
  pmrem.dispose()
  scene.environment = env
  scene.environmentIntensity = intensity
  return env
}

export function addLights(scene, camera) {
  const key = new THREE.DirectionalLight(0xc9d5e8, 2.6)
  key.position.copy(MOON_DIR).multiplyScalar(30)
  const rim = new THREE.DirectionalLight(0x95abc8, 3.2)
  rim.position.set(14, 7, 16)
  const bounce = new THREE.DirectionalLight(0x2b3542, 0.9)
  bounce.position.set(0, -20, 2)
  const hemi = new THREE.HemisphereLight(0x1c2533, 0x040506, 0.5)
  // Faint light travelling with the camera keeps close-ups legible.
  const fill = new THREE.PointLight(0x9fb0c6, 6, 40, 1.6)
  fill.position.set(0, 1.5, 0)
  camera.add(fill)
  scene.add(key, rim, bounce, hemi)
  return { key, rim, bounce, hemi, fill }
}

export function createSky() {
  const geo = new THREE.SphereGeometry(600, 48, 24)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uMoon: { value: MOON_DIR } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_Position.z = gl_Position.w; // always behind everything
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uMoon;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float horizon = exp(-pow(d.y * 5.0, 2.0));
        float glow = pow(max(dot(d, uMoon), 0.0), 6.0);
        float core = pow(max(dot(d, uMoon), 0.0), 60.0);
        vec3 col = vec3(0.008, 0.010, 0.013);
        col += vec3(0.020, 0.024, 0.030) * horizon;
        col += vec3(0.040, 0.046, 0.056) * glow + vec3(0.06, 0.065, 0.075) * core;
        col *= d.y < 0.0 ? mix(1.0, 0.55, clamp(-d.y * 3.0, 0.0, 1.0)) : 1.0;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const sky = new THREE.Mesh(geo, mat)
  sky.frustumCulled = false
  sky.renderOrder = -1
  return sky
}

export function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.18, 'rgba(255,255,255,0.75)')
  grd.addColorStop(0.45, 'rgba(255,255,255,0.12)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * Loads the supplied GLB, turns it nose-to--Z, centres it and scales it to
 * JET_LENGTH. Geometry and material are kept as supplied.
 */
export async function loadJet({ onProgress, anisotropy = 8, navLights = true } = {}) {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL, (e) => {
    if (e.total) onProgress?.(e.loaded / e.total)
  })
  const model = gltf.scene
  model.rotation.y = -Math.PI / 2
  const wrap = new THREE.Group()
  wrap.add(model)
  wrap.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(model)
  const size = box.getSize(new THREE.Vector3())
  const centre = box.getCenter(new THREE.Vector3())
  model.position.sub(centre)
  wrap.scale.setScalar(JET_LENGTH / size.z)

  model.traverse((o) => {
    if (o.isMesh && o.material?.isMeshStandardMaterial) {
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        if (o.material[k]) o.material[k].anisotropy = anisotropy
      }
    }
  })

  const group = new THREE.Group()
  group.add(wrap)
  group.updateMatrixWorld(true)
  const result = { group, model, strobe: null }
  if (navLights) result.strobe = addNavLights(group)
  return result
}

function addNavLights(group) {
  const v = new THREE.Vector3()
  let left = null
  let right = null
  let tail = null
  group.traverse((o) => {
    if (!o.isMesh) return
    const p = o.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)
      if (!left || v.x < left.x) left = v.clone()
      if (!right || v.x > right.x) right = v.clone()
      if (!tail || v.z > tail.z) tail = v.clone()
    }
  })
  const tex = glowTexture()
  const make = (color, pos, size) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex,
        color,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    )
    s.position.copy(pos)
    s.scale.setScalar(size)
    group.add(s)
    return s
  }
  make(0xff2b2b, left.add(new THREE.Vector3(-0.05, 0, 0)), 0.42)
  make(0x2bff7a, right.add(new THREE.Vector3(0.05, 0, 0)), 0.42)
  return make(0xffffff, tail.add(new THREE.Vector3(0, 0, 0.05)), 0.6)
}

// ---------------------------------------------------------------- finishes

export const FINISHES = {
  obsidian: null, // the model as supplied
  pearl: { color: '#e4e1da', metalness: 0.08, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 },
  silver: { color: '#b9bec6', metalness: 1.0, roughness: 0.32, clearcoat: 0.3, clearcoatRoughness: 0.25 },
  navy: { color: '#22406f', metalness: 0.5, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06 },
  bronze: { color: '#b8a184', metalness: 1.0, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12 },
}

/**
 * Repaints the body only: near-black base-colour texels (the paint) take the
 * finish colour; trim, chrome edges and window frames keep their original
 * texels. Geometry, UVs and the normal map are untouched.
 */
export function applyFinish(model, name) {
  const f = FINISHES[name]
  model.traverse((o) => {
    if (!o.isMesh) return
    const src = o.userData.originalMaterial || (o.userData.originalMaterial = o.material)
    if (!f || !src.map) {
      o.material = src
      return
    }
    if (!src.userData.finishCache) src.userData.finishCache = {}
    let mat = src.userData.finishCache[name]
    if (!mat) {
      const img = src.map.image
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const data = g.getImageData(0, 0, c.width, c.height)
      const d = data.data
      const col = new THREE.Color(f.color)
      const r = Math.round(col.r * 255)
      const gg = Math.round(col.g * 255)
      const b = Math.round(col.b * 255)
      for (let i = 0; i < d.length; i += 4) {
        const lum = (d[i] + d[i + 1] + d[i + 2]) / 3
        if (lum < 26) {
          d[i] = r
          d[i + 1] = gg
          d[i + 2] = b
        }
      }
      g.putImageData(data, 0, 0)
      const map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
      map.flipY = src.map.flipY
      map.anisotropy = src.map.anisotropy
      mat = new THREE.MeshPhysicalMaterial({
        map,
        normalMap: src.normalMap,
        metalness: f.metalness,
        roughness: f.roughness,
        clearcoat: f.clearcoat,
        clearcoatRoughness: f.clearcoatRoughness,
        side: src.side,
      })
      src.userData.finishCache[name] = mat
    }
    o.material = mat
  })
}
