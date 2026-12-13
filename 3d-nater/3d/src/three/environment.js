import * as THREE from 'three';
import { noiseGLSL } from './glsl.js';

// Palette (linear values are derived by THREE.Color from sRGB hex).
export const PALETTE = {
  zenith: new THREE.Color('#0b1526'),
  upper: new THREE.Color('#1b2a42'),
  horizon: new THREE.Color('#5d7393'),
  haze: new THREE.Color('#41557a'),
  deepWater: new THREE.Color('#08111f'),
  cyan: new THREE.Color('#8fe6ff'),
  warm: new THREE.Color('#ffae6b'),
};

/* ------------------------------------------------------------------ */
/* Sky dome: smooth overcast gradient, no cloud graphics.              */
/* ------------------------------------------------------------------ */
export function createSky() {
  const geo = new THREE.SphereGeometry(900, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: PALETTE.zenith },
      uUpper: { value: PALETTE.upper },
      uHorizon: { value: PALETTE.horizon },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith, uUpper, uHorizon;
      varying vec3 vDir;
      void main(){
        float y = vDir.y;
        float h = max(y, 0.0);
        vec3 c = mix(uHorizon, uUpper, smoothstep(0.0, 0.22, h));
        c = mix(c, uZenith, smoothstep(0.18, 0.75, h));
        // soft luminous band right above the horizon (overcast light)
        c += uHorizon * 0.22 * exp(-h * 18.0);
        // below horizon (only seen in reflections): keep horizon colour
        c = mix(c, uHorizon * 0.85, smoothstep(0.0, -0.08, y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Mountain ridges: concentric rings with procedural silhouettes.      */
/* ------------------------------------------------------------------ */
function ridgeMaterial({ seed, freq, base, amp, color, capColor, haze, kind, height, waterY }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    uniforms: {
      uSeed: { value: seed },
      uFreq: { value: freq },
      uBase: { value: base },
      uAmp: { value: amp },
      uHeight: { value: height },
      uColor: { value: new THREE.Color(color) },
      uCap: { value: new THREE.Color(capColor) },
      uHaze: { value: PALETTE.horizon.clone() },
      uHazeAmt: { value: haze },
      uWaterY: { value: waterY },
      uKind: { value: kind },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${noiseGLSL}
      uniform float uSeed, uFreq, uBase, uAmp, uHeight, uHazeAmt, uWaterY, uKind;
      uniform vec3 uColor, uCap, uHaze;
      varying vec3 vW;
      varying vec2 vUv;

      float ridge(float a){
        vec2 c = vec2(cos(a), sin(a));
        float n = 0.0, amp = 0.55, f = uFreq;
        for (int i = 0; i < 4; i++){ n += amp * snoise(c * f + uSeed + float(i) * 7.1); f *= 2.15; amp *= 0.45; }
        n = clamp(n * 0.5 + 0.5, 0.0, 1.0);
        float r = 1.0 - abs(snoise(c * uFreq * 1.7 + uSeed * 1.7));
        return uBase + uAmp * (0.8 * pow(n, 1.6) + 0.2 * r * r * n);
      }

      float trees(float a){
        // pine silhouettes: layered conical crowns with varied height
        float N = 340.0;
        float x = a * N / 6.28318;
        float h = 0.0;
        for (int k = 0; k < 3; k++){
          float o = float(k) * 0.37;
          float cell = floor(x + o);
          float f = fract(x + o) - 0.5;
          float rnd = hash12(vec2(cell, uSeed + float(k) * 3.0));
          float th = (0.45 + 0.6 * rnd) * step(0.18, rnd);
          float w = 0.42 + 0.2 * hash12(vec2(cell * 1.3, uSeed + float(k)));
          float cone = clamp(1.0 - abs(f) / w, 0.0, 1.0);
          // stepped branch tiers
          cone = cone * (0.88 + 0.12 * fract(cone * 5.0));
          h = max(h, th * cone);
        }
        float roll = 0.5 + 0.5 * snoise(vec2(cos(a), sin(a)) * 2.2 + uSeed);
        return uBase + uAmp * h * (0.5 + 0.7 * roll);
      }

      void main(){
        float a = atan(vW.z, vW.x);
        float y = vW.y - uWaterY;
        float h = uKind < 0.5 ? ridge(a) : trees(a);
        if (y > h) discard;

        float depth = clamp((h - y) / max(h, 0.001), 0.0, 1.0);
        vec3 col = uColor;

        if (uKind < 0.5) {
          // fake directional relief from the ridge slope
          float e = 0.004;
          float slope = (ridge(a + e) - ridge(a - e)) / (2.0 * e);
          float lit = clamp(0.5 + slope * 0.02, 0.0, 1.0);
          col *= mix(0.78, 1.18, lit);
          // snow caps below the ridge line, broken by noise
          float capN = snoise(vec2(a * 90.0, y * 0.08) + uSeed) * 0.5 + 0.5;
          float streak = snoise(vec2(a * 420.0, y * 0.02 + uSeed)) * 0.5 + 0.5;
          float cap = smoothstep(0.55, 0.9, (1.0 - depth) * 0.8 + capN * 0.3 + streak * 0.02) * smoothstep(0.25, 0.6, y / max(uBase + uAmp, 1.0));
          col = mix(col, uCap * mix(0.82, 1.08, lit), cap * 0.7);
          // vertical gullies
          float g = snoise(vec2(a * 260.0, y * 0.05 + uSeed));
          col *= 0.97 + 0.03 * g;
        } else {
          float s = step(0.72, hash12(floor(vec2(a * 2200.0, y * 6.0))));
          col = mix(col, uCap, s * 0.25 * (1.0 - depth));
        }

        // atmospheric depth: fade into the horizon colour, more toward the base (mist)
        float mist = smoothstep(0.35 * h, 0.0, y) * 0.35;
        col = mix(col, uHaze, clamp(uHazeAmt + mist, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

export function createLandscape(waterY) {
  const group = new THREE.Group();
  const layers = [
    // far, pale range
    { r: 560, height: 120, seed: 3.1, freq: 1.5, base: 14, amp: 74, color: '#3f5476', cap: '#93a9c6', haze: 0.58, kind: 0 },
    // middle range
    { r: 380, height: 80, seed: 11.7, freq: 2.1, base: 6, amp: 44, color: '#273852', cap: '#7f97b6', haze: 0.4, kind: 0 },
    // near foothills
    { r: 230, height: 40, seed: 27.3, freq: 2.8, base: 2.5, amp: 17, color: '#18253a', cap: '#5f7797', haze: 0.24, kind: 0 },
    // treeline along the shore
    { r: 125, height: 14, seed: 5.5, freq: 1, base: 0.5, amp: 5.2, color: '#0b1524', cap: '#556c8b', haze: 0.16, kind: 1 },
  ];
  for (const L of layers) {
    const geo = new THREE.CylinderGeometry(L.r, L.r, L.height, 384, 1, true);
    geo.translate(0, L.height / 2 + waterY - 0.6, 0);
    const mat = ridgeMaterial({
      seed: L.seed, freq: L.freq, base: L.base, amp: L.amp, color: L.color, capColor: L.cap,
      haze: L.haze, kind: L.kind, height: L.height, waterY,
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    group.add(m);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* Overcast environment map for clear-coat reflections                 */
/* ------------------------------------------------------------------ */
export function createEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: /* glsl */ `
      varying vec3 vD;
      void main(){
        float y = vD.y;
        vec3 top = vec3(0.30, 0.38, 0.52);
        vec3 hor = vec3(0.62, 0.72, 0.86);
        vec3 bot = vec3(0.03, 0.05, 0.09);
        vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor * 0.5, bot, pow(-y, 0.4));
        // diffuse bright patch in the overcast sky (soft key)
        vec3 k = normalize(vec3(-0.5, 0.65, 0.4));
        c += vec3(0.55, 0.62, 0.72) * pow(max(dot(vD, k), 0.0), 6.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  envScene.add(new THREE.Mesh(geo, mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(envScene, 0.02);
  pmrem.dispose();
  geo.dispose();
  mat.dispose();
  return rt.texture;
}
