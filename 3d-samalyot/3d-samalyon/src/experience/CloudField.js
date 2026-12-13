import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Procedural cloud-puff atlas (2x2 variants). Alpha = density, RGB = baked
// self-shadowing from a light above, so each billboard reads as a 3D puff.
// ---------------------------------------------------------------------------

function makeNoise(seed) {
  const perm = new Uint8Array(512)
  const p = new Uint8Array(256)
  for (let i = 0; i < 256; i++) p[i] = i
  let s = seed
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647
    const j = s % (i + 1)
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const grad = (h, x, y) => ((h & 1 ? -x : x) + (h & 2 ? -y : y))
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  const noise = (x, y) => {
    const xi = Math.floor(x) & 255
    const yi = Math.floor(y) & 255
    const xf = x - Math.floor(x)
    const yf = y - Math.floor(y)
    const u = fade(xf)
    const v = fade(yf)
    const aa = perm[perm[xi] + yi]
    const ab = perm[perm[xi] + yi + 1]
    const ba = perm[perm[xi + 1] + yi]
    const bb = perm[perm[xi + 1] + yi + 1]
    const x1 = grad(aa, xf, yf) + u * (grad(ba, xf - 1, yf) - grad(aa, xf, yf))
    const x2 = grad(ab, xf, yf - 1) + u * (grad(bb, xf - 1, yf - 1) - grad(ab, xf, yf - 1))
    return x1 + v * (x2 - x1) // ~[-1, 1]
  }
  return (x, y, oct = 5) => {
    let a = 0.5
    let f = 1
    let sum = 0
    for (let o = 0; o < oct; o++) {
      sum += a * noise(x * f, y * f)
      f *= 2.03
      a *= 0.5
    }
    return sum * 0.5 + 0.5
  }
}

function buildAtlas() {
  const cell = 256
  const size = cell * 2
  const data = new Uint8Array(size * size * 4)
  for (let v = 0; v < 4; v++) {
    const fbm = makeNoise(1337 + v * 7919)
    let s = 91 + v * 31
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    // Cumulus silhouette from a few overlapping blobs, flatter at the bottom.
    const blobs = []
    const n = 4 + v
    for (let i = 0; i < n; i++) {
      blobs.push({
        x: (rnd() - 0.5) * 0.9,
        y: (rnd() - 0.4) * 0.5,
        r: 0.28 + rnd() * 0.3,
      })
    }
    const density = (x, y) => {
      let shape = 0
      for (const b of blobs) {
        const dx = x - b.x
        const dy = (y - b.y) * (y < b.y ? 1.6 : 1.0)
        shape = Math.max(shape, 1 - Math.hypot(dx, dy) / b.r)
      }
      const n1 = fbm(x * 2.6 + 11, y * 2.6 + 7)
      let d = shape * 1.35 + (n1 - 0.5) * 1.1 - 0.12
      const r = Math.hypot(x, y)
      d *= 1 - smooth(0.7, 0.98, r)
      return Math.min(1, Math.max(0, d))
    }
    const ox = (v % 2) * cell
    const oy = Math.floor(v / 2) * cell
    for (let j = 0; j < cell; j++) {
      for (let i = 0; i < cell; i++) {
        const x = (i / cell) * 2 - 1
        const y = (j / cell) * 2 - 1 // DataTexture row 0 = bottom, so +y = up
        const d = density(x, y)
        let lit = 0
        if (d > 0.001) {
          // Light from above: accumulate density toward the light.
          const occ = density(x + 0.04, y + 0.1) * 0.55 + density(x + 0.08, y + 0.22) * 0.45
          lit = Math.min(1, Math.max(0, 1 - occ * 0.95 + (y + 1) * 0.08))
        }
        const k = ((oy + j) * size + (ox + i)) * 4
        const fine = fbm(x * 9 + 3, y * 9 + 5, 3)
        const a = Math.pow(d, 1.25) * (0.75 + fine * 0.5)
        data[k] = Math.round(lit * 255)
        data[k + 1] = Math.round(lit * 255)
        data[k + 2] = Math.round(lit * 255)
        data[k + 3] = Math.round(Math.min(1, a) * 255)
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------

const vertexShader = /* glsl */ `
  attribute vec3 iPos;
  attribute vec4 iParams; // scale, rotation, variant, opacity
  uniform vec3 uJetPos;
  uniform vec3 uMoonDir;
  uniform float uFogDensity;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vJet;
  varying float vSilver;
  varying float vFog;

  void main() {
    vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
    float c = cos(iParams.y);
    float s = sin(iParams.y);
    mv.xy += mat2(c, s, -s, c) * position.xy * iParams.x;
    gl_Position = projectionMatrix * mv;

    float v = iParams.z;
    vUv = (uv + vec2(mod(v, 2.0), floor(v / 2.0))) * 0.5;
    vAlpha = iParams.w;

    vec3 toJet = iPos - uJetPos;
    vJet = exp(-dot(toJet, toJet) / (2.0 * 16.0 * 16.0));
    vec3 dir = normalize(iPos - cameraPosition);
    vSilver = pow(max(dot(dir, uMoonDir), 0.0), 4.0);
    float d = -mv.z;
    vFog = 1.0 - exp(-uFogDensity * uFogDensity * d * d);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uBase;
  uniform vec3 uFogColor;
  uniform float uBrightness;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vJet;
  varying float vSilver;
  varying float vFog;

  void main() {
    vec4 t = texture2D(uTex, vUv);
    float a = t.a * vAlpha;
    if (a < 0.004) discard;
    float lit = t.r;
    float b = 0.07 + 0.16 * lit + (0.55 * vJet + 0.5 * vSilver) * (0.25 + 0.75 * lit);
    vec3 col = uBase * b * uBrightness;
    col = mix(col, uFogColor, vFog);
    gl_FragColor = vec4(col, a * (1.0 - vFog * 0.5));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export class CloudField {
  constructor({ count = 700, zMin = -260, zMax = 140, moonDir, fogColor, fogDensity }) {
    this.zMin = zMin
    this.zMax = zMax
    this.length = zMax - zMin
    this.count = count
    this.clouds = []

    // Clustered banks read as real cloud formations rather than noise.
    let s = 4242
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const range = (a, b) => a + (b - a) * rnd()
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5

    const layers = [
      // share, cluster centre generator, puff scale, opacity, spread
      { share: 0.42, c: () => [range(-150, 150), range(-17, -9), range(zMin, zMax)], sc: [12, 30], op: [0.5, 0.85], sp: [26, 4, 26] },
      { share: 0.3, c: () => [sideX(15, 110), range(-7, 9), range(zMin, zMax)], sc: [8, 22], op: [0.35, 0.7], sp: [12, 6, 16] },
      { share: 0.16, c: () => [range(-170, 170), range(16, 42), range(zMin, zMax)], sc: [24, 55], op: [0.2, 0.45], sp: [40, 6, 40] },
      { share: 0.12, c: () => [sideX(9, 28), range(-5, 5), range(zMin, zMax)], sc: [3, 8], op: [0.18, 0.4], sp: [4, 2, 8] },
    ]
    function sideX(min, max) {
      return (rnd() < 0.5 ? -1 : 1) * range(min, max)
    }

    for (const layer of layers) {
      const n = Math.round(count * layer.share)
      let made = 0
      while (made < n) {
        const centre = layer.c()
        const puffs = 5 + Math.floor(rnd() * 6)
        for (let p = 0; p < puffs && made < n; p++) {
          const x = centre[0] + gauss() * layer.sp[0]
          const y = centre[1] + gauss() * layer.sp[1]
          const z = centre[2] + gauss() * layer.sp[2]
          // Keep a clear corridor around the aircraft's flight path.
          if (Math.abs(x) < 8 && Math.abs(y) < 4.5) continue
          this.clouds.push({
            x,
            y,
            z,
            scale: range(layer.sc[0], layer.sc[1]),
            rot: range(-0.35, 0.35),
            variant: Math.floor(rnd() * 4),
            opacity: range(layer.op[0], layer.op[1]),
          })
          made++
        }
      }
    }
    this.count = this.clouds.length

    const plane = new THREE.PlaneGeometry(1, 1)
    const geo = new THREE.InstancedBufferGeometry()
    geo.index = plane.index
    geo.setAttribute('position', plane.getAttribute('position'))
    geo.setAttribute('uv', plane.getAttribute('uv'))
    this.posArr = new Float32Array(this.count * 3)
    this.parArr = new Float32Array(this.count * 4)
    this.posAttr = new THREE.InstancedBufferAttribute(this.posArr, 3).setUsage(THREE.DynamicDrawUsage)
    this.parAttr = new THREE.InstancedBufferAttribute(this.parArr, 4).setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('iPos', this.posAttr)
    geo.setAttribute('iParams', this.parAttr)
    geo.instanceCount = this.count

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTex: { value: buildAtlas() },
        uJetPos: { value: new THREE.Vector3() },
        uMoonDir: { value: moonDir.clone() },
        uBase: { value: new THREE.Color(0.66, 0.7, 0.76) },
        uFogColor: { value: fogColor.clone() },
        uFogDensity: { value: fogDensity },
        uBrightness: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
    })

    this.mesh = new THREE.Mesh(geo, this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2

    this.depth = new Float32Array(this.count)
    this.order = Array.from({ length: this.count }, (_, i) => i)
    this.wz = new Float32Array(this.count)
    this._fwd = new THREE.Vector3()
  }

  /**
   * travel: total distance flown. Clouds are static in the world; moving them
   * by +travel along Z makes the aircraft appear to fly toward -Z. Each puff
   * wraps inside [zMin, zMax] and fades to zero near both ends, deep inside
   * the fog, so recycling is never visible.
   */
  update(travel, camera, jetPos, focus) {
    const { zMin, length, clouds, depth, wz } = this
    const cam = camera.position
    const fwd = camera.getWorldDirection(this._fwd)
    for (let i = 0; i < this.count; i++) {
      const c = clouds[i]
      let z = (c.z + travel - zMin) % length
      if (z < 0) z += length
      z += zMin
      wz[i] = z
      depth[i] = (c.x - cam.x) * fwd.x + (c.y - cam.y) * fwd.y + (z - cam.z) * fwd.z
    }
    this.order.sort((a, b) => depth[b] - depth[a])

    // Segment camera -> focus, used to keep the aircraft unobstructed.
    const sx = cam.x
    const sy = cam.y
    const sz = cam.z
    const dx = focus.x - sx
    const dy = focus.y - sy
    const dz = focus.z - sz
    const segLen2 = dx * dx + dy * dy + dz * dz || 1

    const pos = this.posArr
    const par = this.parArr
    for (let k = 0; k < this.count; k++) {
      const i = this.order[k]
      const c = clouds[i]
      const z = wz[i]
      const edge = smooth(this.zMin, this.zMin + 70, z) * (1 - smooth(this.zMax - 70, this.zMax, z))
      const near = smooth(c.scale * 0.35, c.scale * 0.35 + 6, depth[i])
      // Distance from the camera->jet line of sight.
      let t = ((c.x - sx) * dx + (c.y - sy) * dy + (z - sz) * dz) / segLen2
      t = Math.min(1.15, Math.max(0, t))
      const px = sx + dx * t - c.x
      const py = sy + dy * t - c.y
      const pz = sz + dz * t - z
      const off = Math.sqrt(px * px + py * py + pz * pz)
      const clear = 0.06 + 0.94 * smooth(c.scale * 0.25 + 3, c.scale * 0.55 + 9, off)

      pos[k * 3] = c.x
      pos[k * 3 + 1] = c.y
      pos[k * 3 + 2] = z
      par[k * 4] = c.scale
      par[k * 4 + 1] = c.rot
      par[k * 4 + 2] = c.variant
      par[k * 4 + 3] = c.opacity * edge * near * clear
    }
    this.posAttr.needsUpdate = true
    this.parAttr.needsUpdate = true
    this.material.uniforms.uJetPos.value.copy(jetPos)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.material.uniforms.uTex.value.dispose()
    this.material.dispose()
  }
}
