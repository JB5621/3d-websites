import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { noiseGLSL } from './glsl.js';
import { PALETTE } from './environment.js';

const WaterShader = {
  name: 'FormaWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uDeep: { value: PALETTE.deepWater.clone() },
    uHorizon: { value: PALETTE.horizon.clone() },
    uCyan: { value: PALETTE.cyan.clone() },
    uWarm: { value: PALETTE.warm.clone() },
    uFoot: { value: new THREE.Vector2(4.5, 4.5) },
    uDistort: { value: 0.022 },
    uFogDensity: { value: 0.0045 },
    uWindowGlow: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vW;
    void main(){
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    ${noiseGLSL}
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform float uTime, uDistort, uFogDensity, uWindowGlow;
    uniform vec3 uDeep, uHorizon, uCyan, uWarm;
    uniform vec2 uFoot;
    varying vec4 vUv;
    varying vec3 vW;

    float sdBox(vec2 p, vec2 b){
      vec2 d = abs(p) - b;
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    float height(vec2 p, float t){
      float h = 0.0;
      // long, slow swells
      h += 0.55 * sin(dot(p, vec2(0.18, 0.11)) + t * 0.55);
      h += 0.35 * sin(dot(p, vec2(-0.09, 0.21)) + t * 0.42);
      // wind-driven detail
      h += 0.50 * snoise(p * 0.55 + vec2(t * 0.12, t * 0.07));
      h += 0.26 * snoise(p * 1.35 - vec2(t * 0.18, -t * 0.1));
      #ifdef HIGH_DETAIL
      h += 0.12 * snoise(p * 3.1 + vec2(t * 0.25, t * 0.2));
      #endif
      // concentric ripples spreading from the plinth
      float d = sdBox(p, uFoot);
      h += 0.35 * sin(d * 5.0 - t * 1.6) * exp(-max(d, 0.0) * 0.35) * smoothstep(0.0, 0.4, d);
      return h;
    }

    void main(){
      float t = uTime;
      vec2 p = vW.xz;
      float e = 0.06;
      float h0 = height(p, t);
      vec2 g = vec2(height(p + vec2(e, 0.0), t) - h0, height(p + vec2(0.0, e), t) - h0) / e;

      vec3 toCam = cameraPosition - vW;
      float dist = length(toCam);
      vec3 V = toCam / dist;

      // ripples soften with distance so the far lake reads calm
      float far = smoothstep(18.0, 140.0, dist);
      g *= mix(1.0, 0.25, far);
      // looking straight down the surface reads calmer (less glitter)
      float steep = smoothstep(0.55, 0.95, V.y);
      g *= mix(1.0, 0.55, steep);

      vec3 N = normalize(vec3(-g.x * 0.09, 1.0, -g.y * 0.09));

      vec4 uv = vUv;
      uv.xy += g * uDistort * uv.w * mix(1.0, 0.45, far);
      vec3 refl = texture2DProj(tDiffuse, uv).rgb;

      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      float mirror = mix(0.55, 0.96, fres);

      vec3 base = uDeep * (0.85 + 0.15 * h0);
      vec3 col = mix(base, refl * color, mirror);

      // icy sheen catching the overcast sky on ripple faces
      vec3 R = reflect(-V, N);
      float sheen = pow(max(R.y, 0.0), 2.0) * smoothstep(0.15, 0.9, length(g)) * (1.0 - steep * 0.8);
      col += uHorizon * sheen * 0.06 + uCyan * pow(max(1.0 - ndv, 0.0), 8.0) * 0.05;

      // grounding: soft contact shadow + thin, broken ice rim at the plinth
      float d = sdBox(p, uFoot);
      col *= mix(0.55, 1.0, smoothstep(-0.1, 1.6, d));
      float rimN = snoise(p * 3.0) * 0.5 + 0.5;
      float rim = (1.0 - smoothstep(0.0, 0.14 + rimN * 0.12, d)) * step(-0.05, d);
      col += vec3(0.62, 0.74, 0.88) * rim * (0.12 + 0.16 * rimN);
      // warm spill from the lit ground floor
      col += uWarm * 0.05 * uWindowGlow * exp(-max(d, 0.0) * 0.9) * (0.6 + 0.4 * sin(d * 5.0 - t * 1.6));

      // atmospheric depth toward the horizon
      float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
      col = mix(col, uHorizon * 0.78, clamp(fog, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createWater({ waterY, resolution, highDetail }) {
  const geo = new THREE.PlaneGeometry(1800, 1800);
  const water = new Reflector(geo, {
    clipBias: 0.002,
    textureWidth: resolution.x,
    textureHeight: resolution.y,
    color: new THREE.Color('#c9d6e6'),
    shader: WaterShader,
    multisample: highDetail ? 4 : 0,
  });
  if (highDetail) water.material.defines = { HIGH_DETAIL: '' };
  water.rotation.x = -Math.PI / 2;
  water.position.y = waterY;
  water.renderOrder = -1;
  return water;
}
