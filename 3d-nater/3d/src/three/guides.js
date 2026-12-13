import * as THREE from 'three';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
};

const v = new THREE.Vector3();
function project(camera, x, y, z, w, h, out) {
  v.set(x, y, z).project(camera);
  out.x = (v.x * 0.5 + 0.5) * w;
  out.y = (-v.y * 0.5 + 0.5) * h;
  out.z = v.z;
  return out;
}

/**
 * Architectural guides drawn in an SVG layer, re-projected from the model
 * every frame so they stay aligned with the building through camera moves.
 */
export class GuideOverlay {
  constructor(svg) {
    this.svg = svg;
    this.root = el('g', { class: 'guides', opacity: 0 }, svg);
    const draw = { pathLength: 1, class: 'g-draw' };
    this.eave = el('path', { ...draw, class: 'g-draw g-dash' }, this.root);
    this.dim = el('path', { ...draw }, this.root);
    this.ext = el('path', { ...draw, class: 'g-draw g-faint' }, this.root);
    this.bracket = el('path', { ...draw, class: 'g-draw g-strong' }, this.root);
    this.leader = el('path', { ...draw, class: 'g-draw g-faint' }, this.root);
    this.anchors = Array.from({ length: 4 }, () => el('rect', { width: 7, height: 7, class: 'g-anchor' }, this.root));
    this.hit = el('g', { class: 'g-hit' }, this.root);
    el('circle', { r: 9, class: 'g-hit-ring' }, this.hit);
    el('path', { d: 'M-15 0H-5M5 0H15M0 -15V-5M0 5V15', class: 'g-hit-cross' }, this.hit);
    el('circle', { r: 1.6, class: 'g-hit-dot' }, this.hit);

    this.elevText = el('text', { class: 'g-text' }, this.root);
    this.dimText = el('text', { class: 'g-text g-text-dim' }, this.root);
    this.card = el('g', { class: 'g-card' }, this.root);
    this.cardIdx = el('text', { class: 'g-text g-text-idx', x: 0, y: 0 }, this.card);
    this.cardTitle = el('text', { class: 'g-title', x: 0, y: 17 }, this.card);
    this.cardNote = el('text', { class: 'g-text', x: 0, y: 33 }, this.card);

    this.drawables = [this.eave, this.dim, this.ext, this.bracket, this.leader];
    this.feature = null;
    this.drawT = 0;
    this.alpha = 0;
    this.p = Array.from({ length: 12 }, () => ({ x: 0, y: 0, z: 0 }));
    this.hitPt = { x: 0, y: 0, z: 0 };
  }

  setFeature(f) {
    if (f && f !== this.feature) {
      this.feature = f;
      this.drawT = 0;
      this.cardIdx.textContent = `${String(f.index + 1).padStart(2, '0')} / 08 — EL +${f.elevation} m`;
      this.cardTitle.textContent = f.name;
      this.cardNote.textContent = f.note;
    }
  }

  update(dt, camera, w, h, { visible, hitPoint, motion }) {
    const target = visible && this.feature ? 1 : 0;
    this.alpha += (target - this.alpha) * (1 - Math.exp(-dt * (target ? 7 : 5)));
    if (this.alpha < 0.002 && !target) {
      this.root.setAttribute('opacity', 0);
      return;
    }
    this.root.setAttribute('opacity', this.alpha.toFixed(3));
    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const f = this.feature;
    if (!f) return;

    this.drawT = Math.min(1, this.drawT + dt / (motion ? 0.7 : 0.01));
    const e = 1 - Math.pow(1 - this.drawT, 3);
    this.drawables.forEach((d, i) => {
      const k = Math.min(1, Math.max(0, e * 1.35 - i * 0.07));
      d.style.strokeDashoffset = (1 - k).toFixed(3);
    });

    const P = this.p;
    // eave rectangle corners
    const c = [[-f.hx, f.hz], [f.hx, f.hz], [f.hx, -f.hz], [-f.hx, -f.hz]];
    c.forEach(([x, z], i) => project(camera, x, f.eaveY, z, w, h, P[i]));
    // feature volume corners for brackets
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    let k = 4;
    for (const yy of [f.y0, f.y1]) {
      for (const [x, z] of c) {
        const q = project(camera, x * 0.98, yy, z * 0.98, w, h, P[k % 12]);
        minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
        minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
        k++;
      }
    }
    for (let i = 0; i < 4; i++) {
      minX = Math.min(minX, P[i].x); maxX = Math.max(maxX, P[i].x);
      minY = Math.min(minY, P[i].y); maxY = Math.max(maxY, P[i].y);
    }

    // eave outline (dashed plan line)
    this.eave.setAttribute('d', `M${P[0].x} ${P[0].y}L${P[1].x} ${P[1].y}L${P[2].x} ${P[2].y}L${P[3].x} ${P[3].y}Z`);

    // anchors at eave corners
    this.anchors.forEach((a, i) => {
      a.setAttribute('transform', `translate(${P[i].x} ${P[i].y}) rotate(45) translate(-3.5 -3.5)`);
    });

    // UI regions the annotations must stay clear of (e.g. the Views panel)
    if (!this.avoid || (this.avoidTick = (this.avoidTick || 0) + 1) % 30 === 0) {
      this.avoid = [...document.querySelectorAll('[data-guide-avoid]')].map((n) => n.getBoundingClientRect());
    }
    const hits = (x0, y0, x1, y1) =>
      this.avoid.some((r) => r.width && x1 > r.left - 8 && x0 < r.right + 8 && y1 > r.top - 8 && y0 < r.bottom + 8);

    // corner brackets around the feature
    const pad = 14, L = 14;
    const x0 = minX - pad, y0 = minY - pad, x1 = maxX + pad, y1 = maxY + pad;
    this.bracket.setAttribute(
      'd',
      `M${x0} ${y0 + L}V${y0}H${x0 + L}M${x1 - L} ${y0}H${x1}V${y0 + L}M${x1} ${y1 - L}V${y1}H${x1 - L}M${x0 + L} ${y1}H${x0}V${y1 - L}`,
    );

    // dimension + elevation annotations: right side by default, mirrored left when crowded
    const layout = (side) => {
      let ci = 0;
      for (let i = 1; i < 4; i++) if (side > 0 ? P[i].x > P[ci].x : P[i].x < P[ci].x) ci = i;
      const [cx, cz] = c[ci];
      const top = project(camera, cx, f.y1, cz, w, h, P[8]);
      const bot = project(camera, cx, f.y0, cz, w, h, P[9]);
      const tx = top.x + 26 * side, bx = bot.x + 26 * side;
      const ec = P[ci];
      const extEnd = side > 0
        ? Math.min(Math.max(ec.x + 70, x1 + 46, Math.max(tx, bx) + 44), w - 120)
        : Math.max(Math.min(ec.x - 70, x0 - 46, Math.min(tx, bx) - 44), 120);
      const lo = Math.min(extEnd, ec.x, tx, bx) - (side < 0 ? 100 : 0);
      const hi = Math.max(extEnd, ec.x, tx, bx) + (side > 0 ? 100 : 0);
      const box = [lo, Math.min(top.y, ec.y) - 10, hi, Math.max(bot.y, ec.y) + 10];
      return { top: { x: top.x, y: top.y }, bot: { x: bot.x, y: bot.y }, tx, bx, ec: { x: ec.x, y: ec.y }, extEnd, box };
    };
    let side = 1;
    let A = layout(1);
    if (hits(...A.box)) {
      const B = layout(-1);
      if (!hits(...B.box)) { A = B; side = -1; }
    }
    const { top, bot, tx, bx, ec, extEnd } = A;
    this.dim.setAttribute(
      'd',
      `M${tx} ${top.y}L${bx} ${bot.y}M${tx - 5} ${top.y}H${tx + 5}M${bx - 5} ${bot.y}H${bx + 5}`,
    );
    const hM = ((f.y1 - f.y0) / 10) * 31.6;
    this.dimText.textContent = `H ${hM.toFixed(1)} m`;
    // vertical label beside its line, so it never meets the elevation label
    const mx = (tx + bx) / 2 + 12 * side, my = (top.y + bot.y) / 2;
    this.dimText.setAttribute('x', 0);
    this.dimText.setAttribute('y', 0);
    this.dimText.setAttribute('text-anchor', 'middle');
    this.dimText.setAttribute('transform', `translate(${mx.toFixed(1)} ${my.toFixed(1)}) rotate(${side > 0 ? 90 : -90})`);

    this.ext.setAttribute('d', `M${ec.x + 6 * side} ${ec.y}H${extEnd}M${extEnd} ${ec.y - 4}V${ec.y + 4}`);
    this.elevText.textContent = `EL +${f.elevation} m`;
    this.elevText.setAttribute('text-anchor', side > 0 ? 'start' : 'end');
    this.elevText.setAttribute('x', (extEnd + 8 * side).toFixed(1));
    this.elevText.setAttribute('y', (ec.y + 3).toFixed(1));

    // label card: opposite side to the annotations, kept inside the viewport and clear of UI
    const cardW = 190, cardH = 40;
    let lx = side > 0 ? x0 - cardW : x1 + 24;
    let ly = Math.min(Math.max(y0 - 8, 92), h - 80);
    if (lx < 16 || lx + cardW > w - 16 || hits(lx, ly - 12, lx + cardW, ly + cardH)) {
      lx = side > 0 ? Math.max(16, x0 - cardW) : x1 + 24;
      if (hits(lx, ly - 12, lx + cardW, ly + cardH) || lx + cardW > w - 16) {
        lx = Math.max(16, x0 - cardW);
        ly = Math.max(92, y0 - 56);
      }
    }
    // no clear spot (e.g. feature near the text column): drop the card, keep the drawing
    const blocked = hits(lx, ly - 12, lx + cardW, ly + cardH);
    this.card.style.opacity = blocked ? 0 : 1;
    this.leader.style.opacity = blocked ? 0 : 1;
    this.card.setAttribute('transform', `translate(${lx.toFixed(1)} ${ly.toFixed(1)})`);
    const fromLeft = lx < x0;
    const lxEnd = fromLeft ? lx + cardW - 18 : lx - 6;
    this.leader.setAttribute('d', `M${lxEnd} ${ly + 13}H${fromLeft ? x0 - 4 : x1 + 4}`);

    // hit crosshair
    if (hitPoint) {
      const hp = project(camera, hitPoint.x, hitPoint.y, hitPoint.z, w, h, this.hitPt);
      this.hit.setAttribute('transform', `translate(${hp.x.toFixed(1)} ${hp.y.toFixed(1)})`);
      this.hit.style.opacity = 1;
    } else {
      this.hit.style.opacity = 0;
    }
  }
}
