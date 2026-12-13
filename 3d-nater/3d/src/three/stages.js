// Camera stages, expressed as an orbit around a focus point.
// az/el in degrees, r in world units (building is 10 units tall),
// ox/oy shift the projected image (fraction of viewport; +x right, +y down).
export const STAGES = [
  { key: 'approach', label: 'Approach', az: 38, el: 9, r: 25, ty: 4.6, fov: 34, ox: 0.13, oy: 0.0 },
  { key: 'reflection', label: 'Reflection', az: 8, el: 1.4, r: 24, ty: 2.2, fov: 40, ox: 0.12, oy: 0.0 },
  { key: 'layers', label: 'Layers', az: -44, el: 26, r: 18.5, ty: 6.0, fov: 40, ox: 0.12, oy: -0.02 },
  { key: 'plan', label: 'Roof Plan', az: -14, el: 68, r: 23, ty: 3.4, fov: 38, ox: 0.14, oy: 0.0 },
  { key: 'detail', label: 'Detail', az: 24, el: 12, r: 22.5, ty: 4.85, fov: 35, ox: 0.17, oy: 0.0 },
];

// Narrow / portrait layouts put text above the building, so the image is
// pushed down instead of right and the camera pulls back to fit the width.
export function responsiveStage(s, width, height) {
  const aspect = width / height;
  const out = { ...s };
  if (aspect < 1.05) {
    const fit = Math.pow(1.25 / aspect, 0.72);
    out.r = s.r * fit;
    out.ox = 0;
    out.oy = 0.15;
    if (s.key === 'plan') out.oy = 0.12;
    out.fov = s.fov + 4;
  } else if (aspect < 1.6) {
    // squarer landscape screens: the text column takes a larger share, so
    // pull back a little and keep the pavilion in the right-hand field
    const k = (1.6 - aspect) / 0.55; // 0 at 1.6 → 1 at ~1.05
    out.r = s.r * (1 + 0.42 * k);
    out.ox = Math.max(s.ox, 0.15 + 0.07 * k);
  }
  return out;
}
