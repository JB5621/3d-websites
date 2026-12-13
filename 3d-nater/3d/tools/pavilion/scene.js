// Offline renderer for the "Forma Pavilion" reveal layers.
// One scene, one fixed camera, four passes -> pixel-aligned layers:
//   outline   : architectural line drawing (cyan on midnight)
//   materials : material study under flat, cool light
//   lighting  : dusk light + warm interior lighting
//   finished  : full scene — reflections, snow, atmosphere, bloom, grade
//
// Usage: open /tools/pavilion/index.html via the Vite dev server, then call
// window.renderPass(name) (the capture script in tools/pavilion/capture.mjs does this).

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSky, createLandscape, createEnvironment } from '../../src/three/environment.js';
import { createWater } from '../../src/three/water.js';
import { createSnow, updateSnow } from '../../src/three/snow.js';

const W = 1600, H = 2000;
const WATER_Y = 0;
const HALF = 12; // building half-size (24 m square)
const ROOF = 13.5; // roof half-size incl. overhang
const WALL_H = 5.4;

const params = new URLSearchParams(location.search);
const scale = Number(params.get('scale') || 1);

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W * scale, H * scale, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(33, W / H, 0.5, 3000);
camera.position.set(-41.5, 20.5, 55);
camera.lookAt(0.8, 5.2, -2);

/* ------------------------------------------------------------------ */
/* Materials                                                          */
/* ------------------------------------------------------------------ */
const M = {
  timber: new THREE.MeshStandardMaterial({ color: '#9a5b39', roughness: 0.62 }),
  timberDark: new THREE.MeshStandardMaterial({ color: '#5a3424', roughness: 0.7 }),
  stone: new THREE.MeshStandardMaterial({ color: '#3a4250', roughness: 0.85 }),
  roof: new THREE.MeshStandardMaterial({ color: '#2b3340', roughness: 0.7 }),
  snow: new THREE.MeshStandardMaterial({ color: '#d6e2f0', roughness: 0.92 }),
  deck: new THREE.MeshStandardMaterial({ color: '#6e4a34', roughness: 0.75 }),
  glass: new THREE.MeshStandardMaterial({ color: '#16263b', roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.42 }),
  interior: new THREE.MeshStandardMaterial({ color: '#c9a07a', roughness: 0.8 }),
  furniture: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.8 }),
  glow: new THREE.MeshStandardMaterial({ color: '#ffcf9a', emissive: '#ffb06a', emissiveIntensity: 0, roughness: 1 }),
  pine: new THREE.MeshStandardMaterial({ color: '#1d2b2a', roughness: 0.9 }),
  pool: new THREE.MeshStandardMaterial({ color: '#0d1828', roughness: 0.05, metalness: 0.8 }),
};
const emissives = [];
{
  // soft wind-drift variation for snow surfaces
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 6 + Math.random() * 40;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.025 + Math.random() * 0.04;
    grd.addColorStop(0, `rgba(150,170,200,${a})`);
    grd.addColorStop(1, 'rgba(150,170,200,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r * 1.8, r * 0.6, 0.35, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  M.snow.map = tex;
} // meshes whose glow is toggled per pass

const building = new THREE.Group();
// turned so the quarter-arc winter garden (plan NE) faces the camera
building.rotation.y = Math.PI;
scene.add(building);
const add = (geo, mat, x = 0, y = 0, z = 0, parent = building) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const inGarden = (x, z) => x > 0 && z < 0 && Math.hypot(x, z) > HALF; // NE corner outside the arc

/* deck on the lake */
add(box(30, 0.6, 30), M.deck, 0, 0.1, 0);
add(box(30.2, 0.12, 30.2), M.snow, 0, 0.46, 0);
// cleared entry path to the south door
add(box(3.2, 0.13, 3.6), M.deck, 0, 0.47, 13.4);
// steps into the water
for (let i = 0; i < 3; i++) add(box(5, 0.18, 0.7), M.stone, 0, 0.3 - i * 0.18, 15.4 + i * 0.7);

/* floor + interior glow surfaces */
add(box(24, 0.2, 24), M.interior, 0, 0.6, 0);
const ceiling = add(box(23.6, 0.1, 23.6), M.glow.clone(), 0, WALL_H + 0.45, 0);
emissives.push(ceiling);

/* glass facades + timber fins */
const facade = (len, cx, cz, rotY) => {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  building.add(g);
  add(new THREE.PlaneGeometry(len, WALL_H), M.glass, 0, 0.7 + WALL_H / 2, 0, g);
  const n = Math.round(len / 1.2);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i * len) / n;
    add(box(0.14, WALL_H, 0.55), M.timber, x, 0.7 + WALL_H / 2, 0.3, g);
  }
  add(box(len, 0.25, 0.6), M.timberDark, 0, 0.82, 0.3, g); // sill
};
facade(24, 0, HALF, 0); // south
facade(24, -HALF, 0, -Math.PI / 2); // west
facade(12, HALF, HALF / 2, Math.PI / 2); // east, south half
facade(12, -HALF / 2, -HALF, Math.PI); // north, west half

/* quarter-arc glass gallery (NE) */
{
  const arc = new THREE.CylinderGeometry(HALF, HALF, WALL_H, 64, 1, true, Math.PI / 2, Math.PI / 2);
  add(arc, M.glass, 0, 0.7 + WALL_H / 2, 0);
  for (let i = 0; i <= 16; i++) {
    const t = Math.PI / 2 + (i / 16) * (Math.PI / 2);
    const f = add(box(0.14, WALL_H, 0.55), M.timber, Math.sin(t) * (HALF + 0.3), 0.7 + WALL_H / 2, Math.cos(t) * (HALF + 0.3));
    f.rotation.y = t;
  }
}

/* cross spine walls: blades that break through the facades */
for (const [w, d] of [[0.7, 30], [30, 0.7]]) {
  add(box(w, WALL_H + 0.6, d), M.stone, 0, 0.7 + (WALL_H + 0.6) / 2, 0);
}

/* roof slab with the quarter-arc cut, plus snow */
const roofShape = new THREE.Shape();
roofShape.moveTo(-ROOF, -ROOF);
roofShape.lineTo(ROOF, -ROOF);
roofShape.lineTo(ROOF, 0);
roofShape.absarc(0, 0, ROOF, 0, Math.PI / 2, false);
roofShape.lineTo(-ROOF, ROOF);
roofShape.closePath();
const slab = (depth, mat, y) => {
  const g = new THREE.ExtrudeGeometry(roofShape, { depth, bevelEnabled: false, curveSegments: 64 });
  g.rotateX(-Math.PI / 2);
  return add(g, mat, 0, y, 0);
};
slab(0.75, M.roof, 0.7 + WALL_H + 0.5);
slab(0.22, M.snow, 0.7 + WALL_H + 1.25);

/* raised cross skylight (clerestory monitor) */
{
  const y0 = 0.7 + WALL_H + 1.25;
  for (const [w, d, x, z] of [[3.2, 2 * ROOF - 0.4, 0, 0], [2 * ROOF - 0.4, 3.2, 0, 0]]) {
    add(box(w, 1.9, d), M.glass, x, y0 + 0.95, z);
    const glowStrip = add(box(w - 0.4, 1.4, d - 0.4), M.glow.clone(), x, y0 + 0.85, z);
    glowStrip.userData.dim = true;
    emissives.push(glowStrip);
    add(box(w + 0.6, 0.35, d + 0.2), M.roof, x, y0 + 2.05, z);
    add(box(w + 0.6, 0.14, d + 0.2), M.snow, x, y0 + 2.28, z);
  }
}

/* interior: furniture silhouettes and warm volumes */
{
  // NW atelier tables
  for (let i = 0; i < 3; i++) add(box(6, 0.9, 1.2), M.furniture, -6, 1.15, -4 - i * 2.6);
  // SW screening room box
  add(box(8, 3.4, 7), M.timberDark, -6.5, 2.4, 6.5);
  // SE lounge + hearth
  add(box(4.5, 0.8, 1.6), M.furniture, 6, 1.1, 7.5);
  const hearth = add(box(1.6, 1.2, 0.8), M.glow.clone(), 9.5, 1.3, 4);
  emissives.push(hearth);
  // gallery plinths along the arc
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 2 + ((i + 0.5) / 4) * (Math.PI / 2);
    add(box(1, 1.2, 1), M.interior, Math.sin(t) * 8.5, 1.3, Math.cos(t) * 8.5);
  }
  // warm wall washes inside the glass
  for (const [x, z, ry, len] of [[0, HALF - 0.6, 0, 22], [-HALF + 0.6, 0, Math.PI / 2, 22], [HALF - 0.6, HALF / 2, Math.PI / 2, 10]]) {
    const p = add(new THREE.PlaneGeometry(len, WALL_H - 0.6), M.glow.clone(), x, 0.7 + WALL_H / 2, z);
    p.rotation.y = ry;
    p.material = p.material.clone();
    p.material.side = THREE.DoubleSide;
    emissives.push(p);
    p.userData.wash = true;
  }
}

/* winter garden (NE corner, open to the sky) */
{
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), M.pool);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(10.6, 0.53, -10.6);
  building.add(pool);
  const pines = [[12.6, -7.8, 4.2], [8.2, -12.4, 3.6], [13.2, -12.8, 5], [11, -13.6, 3]];
  for (const [x, z, h] of pines) {
    if (!inGarden(x, z) && Math.hypot(x, z) < HALF + 0.5) continue;
    add(new THREE.ConeGeometry(h * 0.32, h, 10), M.pine, x, 0.5 + h / 2, z);
    add(new THREE.ConeGeometry(h * 0.26, h * 0.45, 10), M.snow, x, 0.5 + h * 0.78, z);
  }
}

/* ------------------------------------------------------------------ */
/* Environment (shared with the hero)                                 */
/* ------------------------------------------------------------------ */
const sky = createSky();
const land = createLandscape(WATER_Y);
const water = createWater({ waterY: WATER_Y, resolution: { x: W, y: H }, highDetail: true });
water.material.uniforms.uFoot.value.set(15, 15);
water.material.uniforms.uTime.value = 7.3;
const snow = createSnow({ waterY: WATER_Y, density: 1.6 });
updateSnow(snow, { time: 4.2, center: new THREE.Vector3(0, 6, 0), scale: (H * scale * 0.5) / Math.tan((camera.fov * Math.PI) / 360), motion: 1 });
const envMap = createEnvironment(renderer);

const flatWater = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ color: '#1c2738', roughness: 0.95 }));
flatWater.rotation.x = -Math.PI / 2;
flatWater.position.y = WATER_Y;

const hemi = new THREE.HemisphereLight('#a9bfdc', '#151d2a', 1);
const key = new THREE.DirectionalLight('#dfe9f7', 1);
key.position.set(-30, 40, 25);
scene.add(hemi, key);
const warm = [];
for (const [x, z] of [[-6, 9], [6, 9], [-9, -4], [-9, 4], [4, -4], [9, 6]]) {
  const l = new THREE.PointLight('#ffa860', 0, 11, 1.8);
  l.position.set(x, 4.6, z);
  scene.add(l);
  warm.push(l);
}

/* ------------------------------------------------------------------ */
/* Passes                                                             */
/* ------------------------------------------------------------------ */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * scale, H * scale, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W * scale, H * scale), 0.35, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function setEnv({ skyOn, landOn, waterMode, snowOn, fog }) {
  for (const o of [sky, land, water, flatWater, snow]) scene.remove(o);
  if (skyOn) scene.add(sky);
  if (landOn) scene.add(land);
  if (waterMode === 'reflect') scene.add(water);
  if (waterMode === 'flat') scene.add(flatWater);
  if (snowOn) scene.add(snow);
  scene.fog = fog ? new THREE.FogExp2('#41557a', fog) : null;
}

function setGlow(intensity) {
  for (const m of emissives) m.material.emissiveIntensity = intensity * (m.userData.wash ? 0.45 : m.userData.dim ? 0.35 : 0.8);
  for (const l of warm) l.intensity = intensity * 7;
}

const outlineObjects = [];
function buildOutline() {
  const lineMat = new THREE.LineBasicMaterial({ color: '#9fe9ff', transparent: true, opacity: 0.95 });
  const faintMat = new THREE.LineBasicMaterial({ color: '#5fa9c4', transparent: true, opacity: 0.35 });
  const fill = new THREE.MeshBasicMaterial({ color: '#0a1424', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  building.traverse((o) => {
    if (!o.isMesh) return;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), lineMat);
    e.matrixAutoUpdate = false;
    o.updateWorldMatrix(true, false);
    e.matrix.copy(o.matrixWorld);
    outlineObjects.push(e);
    o.userData.mat = o.material;
  });
  // perspective survey grid on the lake
  const pts = [];
  for (let i = -60; i <= 60; i += 4) {
    pts.push(i, 0.01, -80, i, 0.01, 80, -80, 0.01, i, 80, 0.01, i);
  }
  const grid = new THREE.BufferGeometry();
  grid.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  outlineObjects.push(new THREE.LineSegments(grid, faintMat));
  outlineObjects.fill = fill;
}

function render(name) {
  setGlow(0);
  building.traverse((o) => { if (o.isMesh && o.userData.mat) o.material = o.userData.mat; });
  for (const o of outlineObjects) scene.remove(o);
  scene.environment = null;
  bloom.enabled = false;
  scene.background = null;

  if (name === 'outline') {
    if (!outlineObjects.length) buildOutline();
    building.traverse((o) => { if (o.isMesh) o.material = outlineObjects.fill; });
    for (const o of outlineObjects) scene.add(o);
    setEnv({});
    scene.background = new THREE.Color('#0a1424');
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.render(scene, camera);
  } else if (name === 'materials') {
    setEnv({ waterMode: 'flat' });
    scene.background = new THREE.Color('#1a2638');
    hemi.intensity = 2.1; key.intensity = 1.6;
    scene.environment = envMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.render(scene, camera);
  } else if (name === 'lighting') {
    setEnv({ waterMode: 'flat' });
    scene.background = new THREE.Color('#121c2c');
    hemi.intensity = 0.9; key.intensity = 0.5;
    scene.environment = envMap;
    setGlow(1.6);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.render(scene, camera);
  } else {
    setEnv({ skyOn: true, landOn: true, waterMode: 'reflect', snowOn: true, fog: 0.0028 });
    hemi.intensity = 1.0; key.intensity = 0.6;
    scene.environment = envMap;
    setGlow(1.3);
    bloom.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    composer.render();
  }
  return canvas.toDataURL('image/png');
}

window.renderPass = render;
// Projects named architectural points to image-space percentages (for annotations).
window.projectPoints = () => {
  const pts = {
    roofArc: [Math.sin(Math.PI * 0.75) * ROOF, 0.7 + WALL_H + 1.4, Math.cos(Math.PI * 0.75) * ROOF],
    skylight: [-7, 0.7 + WALL_H + 3.3, 0],
    glass: [-12, 3.6, 4],
    fins: [5, 4.6, 12.4],
    garden: [11.4, 3, -11.4],
    deck: [-12, 0.5, 15],
  };
  const out = {};
  for (const k in pts) {
    const v = new THREE.Vector3(...pts[k]).applyAxisAngle(new THREE.Vector3(0, 1, 0), building.rotation.y).project(camera);
    out[k] = [+((v.x * 0.5 + 0.5) * 100).toFixed(2), +((-v.y * 0.5 + 0.5) * 100).toFixed(2)];
  }
  return out;
};
window.__pavilionReady = true;
