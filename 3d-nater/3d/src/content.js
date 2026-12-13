// Stage copy. Markup: *italic*, [cyan], {vermilion}. Markers can be combined: *[word]*.
export const STAGE_COPY = [
  {
    view: 'Approach',
    label: 'Three-quarter approach',
    headline: 'Arrive in *still* [winter] light.',
    body: 'A three-quarter approach across the frozen lake — lacquered timber, settled snow and five tiers of upswept eaves, met the way a visitor first sees them.',
  },
  {
    view: 'Reflection',
    label: 'Low reflection',
    headline: 'Drawn once, *held* *{twice}*.',
    body: 'Low along the waterline the pavilion doubles into the lake. Every eave and lantern is measured against its own rippling reflection.',
  },
  {
    view: 'Layers',
    label: 'Diagonal rise',
    headline: 'Roof over roof, *rising* [in rhythm].',
    body: 'A diagonal rise across the roof layers — bracket sets, snow lines and cantilevered rafters stacked into one continuous cadence.',
  },
  {
    view: 'Roof Plan',
    label: 'Elevated plan',
    headline: 'The plan, *seen* [from above].',
    body: 'Near overhead the pavilion resolves into pure geometry: a square core, radiating hips and snow traced along every ridge.',
  },
  {
    view: 'Detail',
    label: 'Final composition',
    headline: 'Every detail, *held* in [focus].',
    body: 'Drawn back to the whole pavilion — lacquered timber, carved brackets and snow-laden eaves, composed in one architectural frame.',
  },
];

export const STRUCTURE_LABELS = [
  'Granite plinth',
  'Lacquered columns',
  'Dougong bracket sets',
  'Upswept eaves',
  'Lattice screens',
  'Cantilevered rafters',
  'Ridge tiles',
  'Hip roof',
  'Bronze finial',
  'Snow line',
];

/** Parse the light markup into word tokens with style flags. */
export function parseHeadline(src) {
  const tokens = [];
  let italic = false, cyan = false, warm = false, buf = '';
  const push = () => {
    if (!buf) return;
    for (const part of buf.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) tokens.push({ space: true });
      else tokens.push({ text: part, italic, cyan, warm });
    }
    buf = '';
  };
  for (const ch of src) {
    if (ch === '*') { push(); italic = !italic; }
    else if (ch === '[' || ch === ']') { push(); cyan = ch === '['; }
    else if (ch === '{' || ch === '}') { push(); warm = ch === '{'; }
    else buf += ch;
  }
  push();
  return tokens;
}

export const SECTIONS = [
  { label: 'Views', href: '#top' },
  { label: 'Structure', href: '#structure' },
  { label: 'Services', href: '#services' },
  { label: 'Process', href: '#inside' },
  { label: 'Contact', href: '#contact' },
];

export const SERVICES = [
  {
    title: 'Architectural Imagery',
    body: 'Still images composed like photographs of buildings that do not yet exist — material, weather and hour chosen with intent.',
    tags: ['Exteriors', 'Interiors', 'Competition boards'],
  },
  {
    title: 'Cinematic Films',
    body: 'Measured camera work, light that moves through the day and sound that sets the scale of a space.',
    tags: ['Walkthroughs', 'Teasers', 'Launch films'],
  },
  {
    title: 'Interactive Experiences',
    body: 'Real-time scenes for the web and the sales suite, where clients explore structure and atmosphere at their own pace.',
    tags: ['Web 3D', 'Configurators', 'Installations'],
  },
];

export const PROCESS = [
  {
    title: 'Concept',
    body: 'A single gesture from our mark — square, cross and quarter-arc — set out as boundary and structure.',
  },
  {
    title: 'Material',
    body: 'Partitions and openings drawn in timber, stone and glass, each carrying its own weight in the plan.',
  },
  {
    title: 'Light',
    body: 'Daylight falls through the cross skylight; warm light gathers at the hearth and along the gallery.',
  },
  {
    title: 'Experience',
    body: 'Furniture, paths and notes make the plan inhabitable — how a visitor will move, pause and look.',
  },
];
