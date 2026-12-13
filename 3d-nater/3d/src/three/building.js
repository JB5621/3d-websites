import * as THREE from 'three';
import { noiseGLSL } from './glsl.js';
import { PALETTE } from './environment.js';

export const MODEL_SCALE = 10; // model is ~1 unit tall -> 10 world units
export const REAL_HEIGHT_M = 31.6; // used for elevation labels

// Shared inspection uniforms (building surface + edge overlay read the same values).
export function createInspectUniforms() {
  return {
    uTime: { value: 0 },
    uHover: { value: new THREE.Vector3(0, 5, 0) },
    uRadius: { value: 0 },
    uStrength: { value: 0 },
    uSplit: { value: 0 }, // 0..1 strength of the split-reveal in inspection mode
    uSplitPos: { value: 0 }, // offset along split axis (world units)
    uSplitDir: { value: new THREE.Vector3(1, 0, 0) },
    uWindow: { value: 1 },
    uCyan: { value: PALETTE.cyan.clone() },
    uWarm: { value: new THREE.Color('#ff9a52') },
  };
}

const maskGLSL = /* glsl */ `
  uniform vec3 uHover, uSplitDir;
  uniform float uRadius, uStrength, uSplit, uSplitPos, uTime;
  float inspectMask(vec3 w){
    float n1 = snoise(w.xy * 0.55 + vec2(w.z * 0.42, uTime * 0.12));
    float n2 = snoise(w.zy * 1.35 + vec2(uTime * -0.09, w.x * 0.3));
    float n = n1 * 0.6 + n2 * 0.4;
    float d = distance(w, uHover);
    float r = uRadius * (1.0 + n * 0.42);
    float m = (1.0 - smoothstep(r * 0.35, r, d)) * uStrength;
    // split reveal (inspection mode): everything past a soft, irregular plane
    float s = dot(w, uSplitDir) - uSplitPos + n * 0.55;
    float split = smoothstep(-0.35, 0.35, s) * uSplit;
    return clamp(max(m, split), 0.0, 1.0);
  }
`;

export function createBuildingMaterial(sourceMaterial, uniforms, envMap) {
  const mat = new THREE.MeshPhysicalMaterial({
    map: sourceMaterial.map,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
    envMap,
    envMapIntensity: 0.85,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  if (mat.map) {
    mat.map.anisotropy = 8;
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWPos;
         varying vec3 vWNormal;
         uniform float uWindow;
         uniform vec3 uCyan, uWarm;
         ${noiseGLSL}
         ${maskGLSL}`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         {
           // Warm window light: amber/orange texels on vertical faces glow softly.
           vec3 s = sqrt(max(diffuseColor.rgb, 0.0)); // approx. back to sRGB
           float mx = max(s.r, max(s.g, s.b));
           float mn = min(s.r, min(s.g, s.b));
           float sat = (mx - mn) / max(mx, 1e-3);
           float ratio = s.g / max(s.r, 1e-3);
           float amber = smoothstep(0.42, 0.55, ratio) * (1.0 - smoothstep(0.78, 0.92, ratio));
           amber *= smoothstep(0.38, 0.6, sat) * smoothstep(0.45, 0.7, s.r) * step(s.b, s.g);
           float vertical = 1.0 - smoothstep(0.2, 0.45, abs(vWNormal.y));
           float lower = 1.0 - smoothstep(4.0, 8.5, vWPos.y) * 0.55;
           float flick = 0.94 + 0.06 * sin(uTime * 2.3 + vWPos.x * 3.0 + vWPos.z * 2.1);
           totalEmissiveRadiance += uWarm * amber * vertical * lower * flick * uWindow * diffuseColor.rgb * 1.7;
         }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
           vec3 Vv = normalize(vViewPosition);
           float rim = pow(1.0 - clamp(abs(dot(normal, Vv)), 0.0, 1.0), 3.0);
           // glass-like polish: a faint icy rim
           outgoingLight += uCyan * rim * 0.07;
           // inspection: cool, translucent blueprint tint under the wireframe
           float m = inspectMask(vWPos);
           vec3 blueprint = vec3(0.012, 0.035, 0.075) + uCyan * rim * 0.35;
           outgoingLight = mix(outgoingLight, blueprint, m * 0.78);
         }
         #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'forma-building';
  return mat;
}

export function createEdgeOverlay(geometry, uniforms, thresholdDeg = 22) {
  const edges = new THREE.EdgesGeometry(geometry, thresholdDeg);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${noiseGLSL}
      ${maskGLSL}
      uniform vec3 uCyan;
      varying vec3 vW;
      void main(){
        float m = inspectMask(vW);
        if (m < 0.01) discard;
        // brighter core near the hover centre, faint lines toward the feathered edge
        float core = smoothstep(0.6, 1.0, m);
        float scan = 0.88 + 0.12 * sin(vW.y * 6.0 - uTime * 2.0);
        // icy cyan lines; only the densest core edges reach the bloom threshold
        vec3 c = uCyan * (0.62 + 0.38 * core) * scan;
        gl_FragColor = vec4(c, m * 0.72);
      }`,
  });
  const lines = new THREE.LineSegments(edges, mat);
  lines.renderOrder = 4;
  lines.frustumCulled = false;
  return lines;
}

/**
 * Measure the model's horizontal extent per height slice and derive the
 * architectural features (plinth, tiers, crown, finial) used for hover guides.
 */
const FEATURE_DEFS = [
  { id: 'plinth', name: 'Stone Plinth', note: 'Granite base · snow-bound terrace', y0: 0.0, y1: 0.075 },
  { id: 'hall', name: 'Ground Hall', note: 'Lacquered columns · lantern bays', y0: 0.075, y1: 0.205 },
  { id: 't2', name: 'Second Tier', note: 'Bracket sets · balustrade walk', y0: 0.205, y1: 0.34 },
  { id: 't3', name: 'Third Tier', note: 'Double eave · cantilevered rafters', y0: 0.34, y1: 0.52 },
  { id: 't4', name: 'Fourth Tier', note: 'Lattice screens · snow line', y0: 0.52, y1: 0.615 },
  { id: 't5', name: 'Fifth Tier', note: 'Upswept hip roof · ridge tiles', y0: 0.615, y1: 0.78 },
  { id: 'crown', name: 'Crown Roof', note: 'Pyramidal cap · drip edge', y0: 0.78, y1: 0.895 },
  { id: 'finial', name: 'Finial', note: 'Bronze spire · ring stack', y0: 0.895, y1: 1.0 },
];

export function analyseFeatures(geometry) {
  const pos = geometry.attributes.position;
  const bins = 100;
  const ex = new Float32Array(bins);
  const ez = new Float32Array(bins);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const b = Math.min(bins - 1, Math.max(0, Math.floor(y * bins)));
    ex[b] = Math.max(ex[b], Math.abs(pos.getX(i)));
    ez[b] = Math.max(ez[b], Math.abs(pos.getZ(i)));
  }
  return FEATURE_DEFS.map((f, index) => {
    let hx = 0, hz = 0, peakY = f.y1, peakW = 0;
    const b0 = Math.floor(f.y0 * bins), b1 = Math.min(bins - 1, Math.ceil(f.y1 * bins) - 1);
    for (let b = b0; b <= b1; b++) {
      hx = Math.max(hx, ex[b]);
      hz = Math.max(hz, ez[b]);
      const w = Math.max(ex[b], ez[b]);
      if (w >= peakW) { peakW = w; peakY = (b + 0.5) / bins; }
    }
    const S = MODEL_SCALE;
    return {
      ...f,
      index,
      y0: f.y0 * S,
      y1: f.y1 * S,
      eaveY: peakY * S,
      hx: Math.max(hx, 0.08) * S,
      hz: Math.max(hz, 0.08) * S,
      elevation: (peakY * REAL_HEIGHT_M).toFixed(2),
      span: (Math.max(hx, hz) * 2 * REAL_HEIGHT_M).toFixed(1),
    };
  });
}

export function featureAt(features, y) {
  for (const f of features) if (y >= f.y0 && y < f.y1) return f;
  return y < 0 ? features[0] : features[features.length - 1];
}
