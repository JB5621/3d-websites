import * as THREE from 'three';

/**
 * One layer of snowfall. Flakes live in a box that wraps around the camera,
 * so the field is endless and keeps falling while the camera rests.
 */
function createLayer({ count, box, size, speed, sway, opacity, nearFade, soft, waterY, color }) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * box.x;
    pos[i * 3 + 1] = (Math.random() * 2 - 1) * box.y;
    pos[i * 3 + 2] = (Math.random() * 2 - 1) * box.z;
    rnd[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uBox: { value: box.clone() },
      uSize: { value: size },
      uScale: { value: 400 },
      uSpeed: { value: speed },
      uSway: { value: sway },
      uOpacity: { value: opacity },
      uNearFade: { value: nearFade },
      uSoft: { value: soft },
      uWaterY: { value: waterY },
      uWind: { value: new THREE.Vector3(0.35, 0, 0.12) },
      uColor: { value: new THREE.Color(color) },
      uMotion: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aRand;
      uniform float uTime, uSize, uScale, uSpeed, uSway, uNearFade, uWaterY, uMotion;
      uniform vec3 uCenter, uBox, uWind;
      varying float vAlpha;
      void main(){
        float t = uTime * uMotion;
        vec3 p = position;
        float sp = uSpeed * (0.65 + 0.7 * aRand);
        p.y -= t * sp;
        p += uWind * t * (0.6 + 0.8 * aRand);
        p.x += sin(t * (0.45 + 0.6 * aRand) + aRand * 31.0) * uSway;
        p.z += cos(t * (0.38 + 0.5 * aRand) + aRand * 17.0) * uSway;
        p = mod(p - uCenter + uBox, 2.0 * uBox) - uBox + uCenter;

        vec4 mv = viewMatrix * vec4(p, 1.0);
        float z = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * (0.55 + 0.9 * aRand) * uScale / max(z, 0.05), 0.0, 64.0);

        float near = smoothstep(uNearFade * 0.4, uNearFade, z);
        float far = 1.0 - smoothstep(uBox.z * 0.55, uBox.z, length(p - uCenter));
        float above = smoothstep(uWaterY, uWaterY + 0.4, p.y);
        vAlpha = near * far * above * (0.55 + 0.45 * aRand);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity, uSoft;
      uniform vec3 uColor;
      varying float vAlpha;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = mix(1.0 - smoothstep(0.55, 1.0, d), exp(-d * d * 3.5), uSoft);
        a *= vAlpha * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return pts;
}

export function createSnow({ waterY, density = 1 }) {
  const group = new THREE.Group();
  const layers = [
    // distant fine veil
    createLayer({ count: Math.round(9000 * density), box: new THREE.Vector3(70, 30, 70), size: 0.07, speed: 0.9, sway: 0.6,
      opacity: 0.55, nearFade: 4, soft: 0.2, waterY, color: '#d9e6f5' }),
    // mid-field flakes around the pavilion
    createLayer({ count: Math.round(3200 * density), box: new THREE.Vector3(22, 14, 22), size: 0.06, speed: 1.15, sway: 0.35,
      opacity: 0.85, nearFade: 2.2, soft: 0.35, waterY, color: '#eef5ff' }),
    // close, defocused flakes for depth
    createLayer({ count: Math.round(160 * density), box: new THREE.Vector3(7, 5, 7), size: 0.16, speed: 0.6, sway: 0.5,
      opacity: 0.32, nearFade: 1.2, soft: 1.0, waterY, color: '#e4efff' }),
  ];
  layers.forEach((l) => group.add(l));
  group.userData.layers = layers;
  return group;
}

export function updateSnow(group, { time, center, scale, motion }) {
  for (const l of group.userData.layers) {
    const u = l.material.uniforms;
    u.uTime.value = time;
    u.uCenter.value.copy(center);
    u.uScale.value = scale;
    u.uMotion.value = motion;
  }
}
