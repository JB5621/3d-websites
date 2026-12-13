import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';

import { createSky, createLandscape, createEnvironment, PALETTE } from './environment.js';
import { createWater } from './water.js';
import { createSnow, updateSnow } from './snow.js';
import {
  MODEL_SCALE, createInspectUniforms, createBuildingMaterial, createEdgeOverlay, analyseFeatures, featureAt,
} from './building.js';
import { GuideOverlay } from './guides.js';
import { STAGES, responsiveStage } from './stages.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;

const WATER_Y = 0.22;
const DEG = Math.PI / 180;
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const TIERS = [
  { name: 'low', dprMax: 1, refl: 0.33, snow: 0.45, msaa: 0, waterHigh: false, bloom: true },
  { name: 'medium', dprMax: 1.5, refl: 0.45, snow: 0.75, msaa: 2, waterHigh: false, bloom: true },
  { name: 'high', dprMax: 2, refl: 0.6, snow: 1, msaa: 4, waterHigh: true, bloom: true },
];

function detectTier(renderer) {
  const gl = renderer.getContext();
  let gpu = '';
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  if (dbg) gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced) {
    const i = TIERS.findIndex((t) => t.name === forced);
    if (i >= 0) return i;
  }
  if (software) return 0;
  if (coarse || cores <= 4 || mem <= 4) return 1;
  return 2;
}

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes;
    varying vec2 vUv;
    float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      float vig = smoothstep(0.92, 0.28, length(q * vec2(1.0, 1.2)));
      c.rgb *= mix(0.78, 1.0, vig);
      // gentle split-tone: cool shadows, keep warm highlights
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb += vec3(-0.004, 0.004, 0.014) * (1.0 - l);
      c.rgb += (h(vUv * uRes + fract(uTime * 7.0) * 91.0) - 0.5) * 0.014;
      gl_FragColor = c;
    }`,
};

export class Experience {
  constructor({ canvas, guides, callbacks = {} }) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.reducedMotion = false;
    this.stage = 0;
    this.ready = false;
    this.inspect = false;
    this.time = 0;
    this.snowTime = 0;
    this.visible = true;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(PALETTE.zenith);

    this.tierIndex = detectTier(this.renderer);
    this.tier = TIERS[this.tierIndex];
    this.dprScale = 1;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(PALETTE.haze, 0.0045);
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);

    this.envMap = createEnvironment(this.renderer);
    this.scene.add(createSky());
    this.scene.add(createLandscape(WATER_Y));

    // Lighting: soft overcast key + cool sky fill + two faint warm lantern lights
    this.scene.add(new THREE.HemisphereLight('#a7bddb', '#16202f', 1.35));
    const key = new THREE.DirectionalLight('#dfe9f7', 1.25);
    key.position.set(-14, 22, 12);
    this.scene.add(key);
    const back = new THREE.DirectionalLight('#7f9fca', 0.55);
    back.position.set(16, 8, -18);
    this.scene.add(back);
    for (const [x, z] of [[3.2, 5.6], [-5.6, 3.0]]) {
      const l = new THREE.PointLight('#ff9d55', 4.5, 9, 1.6);
      l.position.set(x, 1.5, z);
      this.scene.add(l);
    }

    this.inspectUniforms = createInspectUniforms();
    this.inspectUniforms.uWindow.value = 0;

    this.size = { w: 1, h: 1 };
    this.water = createWater({ waterY: WATER_Y, resolution: { x: 512, y: 512 }, highDetail: this.tier.waterHigh });
    this.scene.add(this.water);

    this.snow = createSnow({ waterY: WATER_Y, density: this.tier.snow });
    this.scene.add(this.snow);

    this.guides = guides ? new GuideOverlay(guides) : null;

    // camera rig
    this.rig = { ...STAGES[0] };
    this.trans = null;
    this.pointer = { x: 0, y: 0 };
    this.par = { x: 0, y: 0 };
    this.hoverPointer = { x: 0, y: 0, inside: false, dirty: false };
    this.raycaster = new THREE.Raycaster();
    this.raycaster.firstHitOnly = true;
    this.hoverHit = null;
    this.hoverFeature = null;
    this.hoverTarget = new THREE.Vector3(0, 5, 0);
    this.autoFeatureTimer = 0;
    this.autoFeatureIndex = 5;

    this.fps = { acc: 0, frames: 0, low: 0, high: 0 };

    this.setupComposer();
    this.resize();
    this.applyRig(0);

    this.timer = new THREE.Timer();
    this.renderer.setAnimationLoop(() => this.tick());
  }

  setupComposer() {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.tier.msaa });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.55, 0.82);
    this.bloom.enabled = this.tier.bloom;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
  }

  /* --------------------------------------------------------------- */
  async load(url) {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url, (e) => {
      if (e.lengthComputable && e.total) this.cb.onProgress?.(Math.min(0.88, (e.loaded / e.total) * 0.88));
    });
    this.cb.onProgress?.(0.9);
    let mesh = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    if (!mesh) throw new Error('No mesh in model');

    const geometry = mesh.geometry;
    geometry.computeBoundsTree();
    this.features = analyseFeatures(geometry);

    const material = createBuildingMaterial(mesh.material, this.inspectUniforms, this.envMap);
    const building = new THREE.Mesh(geometry, material);
    building.raycast = acceleratedRaycast;
    building.scale.setScalar(MODEL_SCALE);
    this.building = building;
    this.scene.add(building);

    await new Promise((r) => setTimeout(r, 30));
    this.cb.onProgress?.(0.94);
    const edges = createEdgeOverlay(geometry, this.inspectUniforms, 24);
    edges.scale.setScalar(MODEL_SCALE);
    this.scene.add(edges);
    this.edges = edges;

    this.cb.onProgress?.(0.97);
    try {
      await this.renderer.compileAsync(this.scene, this.camera);
    } catch {
      /* compileAsync is an optimisation only */
    }
    // render one frame behind the loader so the first visible frame is warm
    this.render();
    this.cb.onProgress?.(1);
    this.ready = true;
  }

  /** Cinematic intro: start wide and high, settle into stage 1. */
  intro() {
    const s = this.stageParams(0);
    if (this.reducedMotion) {
      this.rig = { ...s };
      this.inspectUniforms.uWindow.value = 1;
      return;
    }
    this.rig = { ...s, r: s.r * 1.45, el: s.el + 16, az: s.az + 28, ty: s.ty + 1.5 };
    this.trans = { from: { ...this.rig }, to: s, t: 0, dur: 2.6, lift: 0, silent: true };
    this.windowRamp = 0;
  }

  stageParams(i) {
    return responsiveStage(STAGES[i], this.size.w, this.size.h);
  }

  get transitioning() {
    return !!this.trans;
  }

  goTo(i, { duration } = {}) {
    if (i < 0 || i >= STAGES.length) return false;
    const to = this.stageParams(i);
    const from = { ...this.rig };
    // shortest azimuth path
    let d = to.az - from.az;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    to.az = from.az + d;
    const dur = duration ?? (this.reducedMotion ? 0.55 : 1.4);
    const span = Math.abs(i - this.stage);
    this.trans = { from, to, t: 0, dur, lift: this.reducedMotion ? 0 : Math.min(1, span) };
    this.stage = i;
    return true;
  }

  /** Instant cut (reduced motion fallback, deep links, tests). */
  jumpTo(i) {
    this.stage = i;
    this.trans = null;
    this.rig = { ...this.stageParams(i) };
    this.inspectUniforms.uWindow.value = 1;
    this.cb.onTransitionEnd?.(i);
  }

  setPointer(nx, ny) {
    this.pointer.x = nx;
    this.pointer.y = ny;
  }

  setHoverPointer(x, y, inside) {
    this.hoverPointer.x = x;
    this.hoverPointer.y = y;
    this.hoverPointer.inside = inside;
    this.hoverPointer.dirty = true;
  }

  setInspect(on) {
    this.inspect = on;
    const u = this.inspectUniforms;
    if (on) {
      u.uSplitPos.value = 9;
      this.autoFeatureTimer = 0;
      this.autoFeatureIndex = 5;
    }
  }

  /** Skip rendering (and the work that only feeds rendering) while the hero is off-screen. */
  setVisible(v) {
    this.visible = v;
    if (v) this.timer.update(); // avoid a large first delta after resuming
  }

  setReducedMotion(v) {
    this.reducedMotion = v;
  }

  /* --------------------------------------------------------------- */
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.size = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, this.tier.dprMax) * this.dprScale;
    this.dpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloom.setSize(Math.round(w * dpr * 0.5), Math.round(h * dpr * 0.5));
    this.grade.uniforms.uRes.value.set(w * dpr, h * dpr);
    const rs = this.tier.refl * Math.min(dpr, 1.5);
    this.water.getRenderTarget().setSize(Math.max(256, Math.round(w * rs)), Math.max(256, Math.round(h * rs)));

    if (!this.trans) this.rig = { ...this.rig, ...this.stageParams(this.stage), az: this.stageParams(this.stage).az };
    else this.trans.to = { ...this.stageParams(this.stage), az: this.trans.to.az };
  }

  applyRig(dt) {
    const r = this.rig;
    const motion = !this.reducedMotion;
    this.par.x = damp(this.par.x, motion ? this.pointer.x : 0, 2.4, dt);
    this.par.y = damp(this.par.y, motion ? this.pointer.y : 0, 2.4, dt);

    const az = (r.az + this.par.x * 4.2) * DEG;
    let el = (r.el - this.par.y * 2.6) * DEG;
    const rad = r.r;
    const tx = this.par.x * 0.35, ty = r.ty + this.par.y * 0.2, tz = 0;

    // keep the lens above the waterline
    const minY = WATER_Y + 0.45;
    if (ty + rad * Math.sin(el) < minY) el = Math.asin((minY - ty) / rad);

    const cam = this.camera;
    cam.position.set(tx + rad * Math.cos(el) * Math.sin(az), ty + rad * Math.sin(el), tz + rad * Math.cos(el) * Math.cos(az));
    cam.up.set(0, 1, 0);
    cam.lookAt(tx, ty, tz);
    cam.fov = r.fov;
    cam.aspect = this.size.w / this.size.h;
    const { w, h } = this.size;
    // subtle parallax also drifts the framing a touch for depth
    const ox = r.ox + this.par.x * 0.006, oy = r.oy;
    cam.setViewOffset(w, h, -ox * w, -oy * h, w, h);
    cam.updateProjectionMatrix();
  }

  updateTransition(dt) {
    const tr = this.trans;
    if (!tr) return;
    tr.t = Math.min(1, tr.t + dt / tr.dur);
    const e = easeInOut(tr.t);
    const out = {};
    for (const k of ['az', 'el', 'r', 'ty', 'fov', 'ox', 'oy']) out[k] = tr.from[k] + (tr.to[k] - tr.from[k]) * e;
    // a gentle crane arc keeps the building in frame mid-move
    const arc = Math.sin(Math.PI * e);
    out.r *= 1 + 0.07 * arc * tr.lift;
    out.el += 2.5 * arc * tr.lift;
    this.rig = { ...this.rig, ...out };
    if (tr.t >= 1) {
      this.trans = null;
      this.cb.onTransitionEnd?.(this.stage);
    }
  }

  updateHover(dt) {
    const u = this.inspectUniforms;
    const hp = this.hoverPointer;
    if (this.building && (hp.dirty || this.trans || Math.abs(this.par.x - this.pointer.x) > 0.002)) {
      hp.dirty = false;
      let hit = null;
      if (hp.inside) {
        const ndc = new THREE.Vector2((hp.x / this.size.w) * 2 - 1, -(hp.y / this.size.h) * 2 + 1);
        this.raycaster.setFromCamera(ndc, this.camera);
        const hits = this.raycaster.intersectObject(this.building, false);
        hit = hits[0] || null;
        if (hit && hit.point.y < WATER_Y) hit = null;
      }
      this.hoverHit = hit ? hit.point.clone() : null;
      const f = hit ? featureAt(this.features, hit.point.y) : null;
      if (f !== this.hoverFeature) {
        this.hoverFeature = f;
        this.cb.onHover?.(f);
      }
    }

    const hovering = !!this.hoverHit;
    if (hovering) {
      if (u.uStrength.value < 0.02) u.uHover.value.copy(this.hoverHit);
      this.hoverTarget.copy(this.hoverHit);
    }
    u.uHover.value.x = damp(u.uHover.value.x, this.hoverTarget.x, 10, dt);
    u.uHover.value.y = damp(u.uHover.value.y, this.hoverTarget.y, 10, dt);
    u.uHover.value.z = damp(u.uHover.value.z, this.hoverTarget.z, 10, dt);
    u.uRadius.value = damp(u.uRadius.value, hovering ? 3.1 : 0.4, hovering ? 4.5 : 3, dt);
    u.uStrength.value = damp(u.uStrength.value, hovering ? 1 : 0, hovering ? 6 : 3.2, dt);

    // inspection mode: split reveal swept in from the screen-right side
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    u.uSplitDir.value.lerp(right, 1 - Math.exp(-8 * dt)).normalize();
    u.uSplit.value = damp(u.uSplit.value, this.inspect ? 1 : 0, this.inspect ? 4 : 3, dt);
    u.uSplitPos.value = damp(u.uSplitPos.value, this.inspect ? 0.4 : 9, this.reducedMotion ? 20 : 1.9, dt);

    // guides
    let gf = this.hoverFeature;
    if (!gf && this.inspect && this.features) {
      this.autoFeatureTimer -= dt;
      if (this.autoFeatureTimer <= 0) {
        this.autoFeatureTimer = 2.8;
        this.autoFeatureIndex = (this.autoFeatureIndex + 1) % this.features.length;
        if (this.features[this.autoFeatureIndex].id === 'plinth') this.autoFeatureIndex = 1;
      }
      gf = this.features[this.autoFeatureIndex];
    }
    if (this.guides) {
      this.guides.setFeature(gf);
      this.guides.update(dt, this.camera, this.size.w, this.size.h, {
        visible: !!gf,
        hitPoint: this.hoverHit,
        motion: !this.reducedMotion,
      });
    }
    if (gf !== this.lastGuideFeature) {
      this.lastGuideFeature = gf;
      this.cb.onGuideFeature?.(gf || null);
    }
  }

  monitor(dt) {
    const f = this.fps;
    f.acc += dt;
    f.frames++;
    if (f.acc < 1.5) return;
    const fps = f.frames / f.acc;
    f.acc = 0;
    f.frames = 0;
    if (fps < 42 && this.dprScale > 0.6) {
      f.low++;
      if (f.low >= 1) {
        this.dprScale = Math.max(0.6, this.dprScale - 0.15);
        f.low = 0;
        this.resize();
      }
    } else if (fps > 58 && this.dprScale < 1) {
      f.high++;
      if (f.high >= 3) {
        this.dprScale = Math.min(1, this.dprScale + 0.1);
        f.high = 0;
        this.resize();
      }
    } else {
      f.low = 0;
      f.high = 0;
    }
    this.cb.onFps?.(fps, this.tier.name, this.dprScale);
  }

  tick() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 1 / 20);
    if (!this.visible) return;
    this.time += dt;
    this.snowTime += dt * (this.reducedMotion ? 0.55 : 1);

    this.updateTransition(dt);
    this.applyRig(dt);

    const u = this.inspectUniforms;
    u.uTime.value = this.time;
    if (this.windowRamp !== undefined && u.uWindow.value < 1) {
      u.uWindow.value = Math.min(1, u.uWindow.value + dt / 2.4);
    }
    this.water.material.uniforms.uTime.value = this.time * (this.reducedMotion ? 0.6 : 1);
    this.water.material.uniforms.uWindowGlow.value = u.uWindow.value;
    const scale = (this.size.h * this.dpr * 0.5) / Math.tan((this.camera.fov * DEG) / 2);
    updateSnow(this.snow, { time: this.snowTime, center: this.camera.position, scale, motion: 1 });

    this.updateHover(dt);
    this.grade.uniforms.uTime.value = this.time;
    if (this.ready) this.render();
    this.monitor(dt);
  }

  render() {
    this.composer.render();
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }
}
