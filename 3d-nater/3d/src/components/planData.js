// Plan of the Forma Pavilion (the same building rendered in "From Structure to
// Atmosphere"). 1 m = 30 units, plan centre (500, 500), north up.
// 24 m square (140–860), deck 30 m (50–950), cross spine walls, quarter-arc
// glass gallery in the NE quadrant with an open winter garden outside the arc.
//
// Each element: { layer, kind, ...svg attrs }. kind: 'path' (stroked, drawn on),
// 'fill' (faded in), 'text' (faded in). Layers build in order 0 → 6.

export const LAYERS = [
  { key: 'boundary', label: 'Outer boundary', step: 0, from: 0.02, to: 0.16 },
  { key: 'structure', label: 'Structural walls', step: 0, from: 0.13, to: 0.3 },
  { key: 'partitions', label: 'Interior partitions', step: 1, from: 0.28, to: 0.44 },
  { key: 'openings', label: 'Openings', step: 1, from: 0.41, to: 0.55 },
  { key: 'light', label: 'Light', step: 2, from: 0.53, to: 0.67 },
  { key: 'furniture', label: 'Furniture', step: 3, from: 0.65, to: 0.79 },
  { key: 'annotations', label: 'Annotations', step: 3, from: 0.77, to: 0.9 },
];
export const MARKERS_FROM = 0.88;

const C = 500;
const P = [];
const path = (layer, d, cls = '') => P.push({ layer, kind: 'path', d, cls });
const fill = (layer, d, cls = '') => P.push({ layer, kind: 'fill', d, cls });
const text = (layer, x, y, t, cls = '', extra = {}) => P.push({ layer, kind: 'text', x, y, t, cls, ...extra });
const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const polar = (r, deg) => [C + r * Math.sin((deg * Math.PI) / 180), C - r * Math.cos((deg * Math.PI) / 180)];

/* 0 — outer boundary ------------------------------------------------ */
path(0, rect(50, 50, 900, 900), 'p-deck');
path(0, 'M140 140H500A360 360 0 0 1 860 500V860H140Z', 'p-wall-outer');
path(0, 'M152 152H500A348 348 0 0 1 848 500V848H152Z', 'p-wall-inner');
path(0, 'M500 140H860V500', 'p-dash'); // garden parapet line
for (let i = 0; i < 3; i++) path(0, `M${440 - i * 8} ${872 + i * 22}H${560 + i * 8}`, 'p-thin'); // entry steps
path(0, 'M432 916V950M568 916V950', 'p-thin');

/* 1 — structure ----------------------------------------------------- */
path(1, rect(50, 489, 900, 22), 'p-struct'); // east–west spine
path(1, rect(489, 50, 22, 900), 'p-struct'); // north–south spine
for (const [x, y] of [[320, 320], [320, 680], [680, 680], [680, 320]]) path(1, rect(x - 8, y - 8, 16, 16), 'p-struct');
// timber fin rhythm (1.2 m) along the glazed facades
for (let x = 176; x < 860; x += 36) if (x < 474 || x > 526) path(1, `M${x} 860v14`, 'p-tick');
for (let y = 176; y < 860; y += 36) if (y < 474 || y > 526) path(1, `M140 ${y}h-14`, 'p-tick');
for (let x = 176; x < 500; x += 36) if (x < 474) path(1, `M${x} 140v-14`, 'p-tick');
for (let y = 536; y < 860; y += 36) path(1, `M860 ${y}h14`, 'p-tick');
for (let a = 5.625; a < 90; a += 11.25) {
  const [x1, y1] = polar(360, a), [x2, y2] = polar(374, a);
  path(1, `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`, 'p-tick');
}
// raised cross skylight above (dashed: overhead)
path(1, rect(101, 452, 798, 96), 'p-overhead');
path(1, rect(452, 101, 96, 798), 'p-overhead');

/* 2 — interior partitions ------------------------------------------ */
path(2, rect(185, 590, 240, 210), 'p-part'); // screening room
path(2, rect(372, 172, 100, 108), 'p-part p-glass'); // meeting room (glass)
path(2, 'M560 780H800M680 780V848M560 780V848', 'p-part'); // services along the south wall
path(2, 'M500 270A230 230 0 0 1 730 500', 'p-part p-glass'); // gallery inner screen
path(2, 'M760 560V760', 'p-part'); // hearth wall return

/* 3 — openings ------------------------------------------------------ */
// main entry (double doors) — jambs and swings
path(3, 'M470 848V860M530 848V860', 'p-open');
path(3, 'M470 848A30 30 0 0 1 500 818M500 848V818', 'p-swing');
path(3, 'M530 848A30 30 0 0 0 500 818', 'p-swing');
// passages through the spines
for (const [x, y, vert] of [[330, 500, false], [500, 330, true], [670, 500, false], [500, 690, true]]) {
  if (vert) path(3, `M478 ${y - 24}H522M478 ${y + 24}H522`, 'p-open');
  else path(3, `M${x - 24} 478V522M${x + 24} 478V522`, 'p-open');
}
// screening room door, meeting door, services doors
path(3, 'M425 640V680M425 640A40 40 0 0 1 465 680', 'p-swing');
path(3, 'M372 240H340M372 210A30 30 0 0 0 342 240', 'p-swing');
path(3, 'M600 780A28 28 0 0 1 628 752M600 780V752', 'p-swing');
path(3, 'M720 780A28 28 0 0 1 748 752M720 780V752', 'p-swing');
// glazing lines inside the facades
path(3, 'M160 856H460M540 856H840', 'p-glazing');
path(3, 'M144 160V480M144 520V840', 'p-glazing');
path(3, 'M856 520V840', 'p-glazing');
path(3, 'M160 144H480', 'p-glazing');
path(3, 'M500 144A356 356 0 0 1 856 500', 'p-glazing');
// garden gate
path(3, 'M640 140V152M680 140V152', 'p-open');

/* 4 — light --------------------------------------------------------- */
fill(4, rect(101, 452, 798, 96), 'f-sky');
fill(4, rect(452, 101, 96, 798), 'f-sky');
fill(4, circle(805, 655, 120), 'f-warm');
fill(4, 'M500 140A360 360 0 0 1 860 500H730A230 230 0 0 0 500 270Z', 'f-warm-soft');
fill(4, rect(195, 600, 220, 26), 'f-warm'); // screen glow
fill(4, circle(790, 210, 40), 'f-pool');

/* 5 — furniture ----------------------------------------------------- */
for (const y of [210, 290, 370]) {
  path(5, rect(180, y, 160, 34), 'p-furn');
  for (let x = 196; x < 340; x += 36) path(5, circle(x, y - 12, 7) + circle(x, y + 46, 7), 'p-chair');
}
path(5, rect(392, 196, 60, 60), 'p-furn'); // meeting table
for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) path(5, rect(214 + c * 34, 660 + r * 34, 24, 20), 'p-seat');
path(5, 'M200 612H410', 'p-screen');
path(5, 'M630 596H740V632H666V700H630Z', 'p-furn'); // lounge sofa
path(5, rect(676, 642, 48, 40), 'p-furn');
fill(5, rect(818, 616, 28, 78), 'f-hearth');
for (const a of [11.25, 33.75, 56.25, 78.75]) {
  const [x, y] = polar(290, a);
  path(5, rect(x - 15, y - 15, 30, 30), 'p-furn');
}
path(5, 'M545 300A200 200 0 0 1 700 455', 'p-thin'); // gallery bench
for (const [x, y, r] of [[700, 168, 22], [842, 330, 20], [838, 178, 16], [736, 206, 14], [800, 290, 12]]) {
  path(5, circle(x, y, r) + `M${x - r * 0.6} ${y}h${r * 1.2}M${x} ${y - r * 0.6}v${r * 1.2}`, 'p-tree');
}
path(5, circle(790, 210, 40), 'p-thin');

/* 6 — annotations --------------------------------------------------- */
path(6, 'M140 92H860M140 82V102M860 82V102M500 86V98', 'p-dim');
text(6, 500, 74, '24.00 m', 't-dim');
path(6, 'M92 140V860M82 140H102M82 860H102', 'p-dim');
text(6, 70, 500, '24.00 m', 't-dim', { transform: 'rotate(-90 70 500)' });
path(6, 'M8 500H40M960 500H992', 'p-section');
text(6, 24, 486, 'A', 't-section');
text(6, 976, 486, 'A', 't-section');
text(6, 300, 470, 'ATELIER', 't-room');
text(6, 305, 830, 'SCREENING ROOM', 't-room');
text(6, 690, 740, 'LOUNGE · HEARTH', 't-room');
text(6, 610, 420, 'GALLERY', 't-room');
text(6, 770, 120, 'WINTER GARDEN', 't-room');
text(6, 500, 975, 'ENTRY', 't-room');
text(6, 680, 815, 'SERVICES', 't-room t-small');
path(6, circle(925, 925, 24) + 'M925 895L933 925H917Z', 'p-north');
text(6, 925, 965, 'N', 't-dim');
path(6, 'M60 1000H240M60 992V1008M120 994V1006M180 994V1006M240 992V1008', 'p-dim');
text(6, 60, 1030, '0', 't-small');
text(6, 240, 1030, '6 m', 't-small');
text(6, 1000, 1030, 'FORMA PAVILION · PLAN 1:200 · CONCEPT STUDY', 't-small', { textAnchor: 'end' });

export const PLAN = P;

export const MARKERS = [
  { id: 'gallery', x: 640, y: 340, title: 'Quarter-arc gallery', note: 'A 12 m radius glass gallery traces the arc of the Forma mark; plinths sit on the line of light.' },
  { id: 'garden', x: 790, y: 210, title: 'Winter garden', note: 'Open to the sky — snow falls straight into the plan around a still reflecting pool.' },
  { id: 'spine', x: 500, y: 500, title: 'Cross spine', note: 'Two stone spines divide the plan into four studios and carry the raised clerestory.' },
  { id: 'screening', x: 305, y: 700, title: 'Screening room', note: 'A timber box for cinematic reviews — the only room kept from daylight.' },
  { id: 'hearth', x: 805, y: 655, title: 'Hearth', note: 'The warm anchor of the plan, on axis with the east arm of the skylight.' },
];

export const VIEWBOX = { x: -20, y: 40, w: 1040, h: 1010 };
