// All copy and media for the sections below the hero. Media files live in
// public/media and are rendered from the GLB by `npm run render:videos`.

export const media = (id) => ({
  src: `${import.meta.env.BASE_URL}media/${id}.mp4`,
  poster: `${import.meta.env.BASE_URL}media/${id}.jpg`,
})

export const FLEET = [
  {
    id: 'obsidian',
    name: 'Umbra',
    finish: 'Obsidian Black',
    line: 'Our flagship for long overnight flights. Gloss black outside, a quiet cabin inside.',
    detail:
      'Umbra is built for flights that start after dark and end at sunrise. Deep black paint, calm cabin lighting and a crew that knows when to leave you to rest.',
    ...media('aircraft-obsidian'),
  },
  {
    id: 'pearl',
    name: 'Lumen',
    finish: 'Pearl White',
    line: 'Bright and calm. Made for early departures and days on the coast.',
    detail:
      'Lumen catches the first light of the day. Its pearl finish and light, airy cabin suit short hops between coastlines and early-morning meetings.',
    ...media('aircraft-pearl'),
  },
  {
    id: 'silver',
    name: 'Argent',
    finish: 'Brushed Silver',
    line: 'Bare metal with a hand-brushed finish. Pure engineering, nothing added.',
    detail:
      'Argent celebrates the aircraft itself: a brushed metallic finish, clean lines and a simple, functional interior for people who love the machine.',
    ...media('aircraft-silver'),
  },
  {
    id: 'navy',
    name: 'Marine',
    finish: 'Deep Navy',
    line: 'Deep blue lacquer. Discreet on the ground, distinctive in the air.',
    detail:
      'Marine wears a deep navy lacquer that turns almost black at night. It suits travellers who prefer to arrive without being noticed.',
    ...media('aircraft-navy'),
  },
  {
    id: 'bronze',
    name: 'Aurum',
    finish: 'Champagne Bronze',
    line: 'A warm metallic finish for celebrations, signings and arrivals worth remembering.',
    detail:
      'Aurum is our most expressive edition. Its champagne-bronze finish glows under the apron lights. Choose it for the flights you will want to remember.',
    ...media('aircraft-bronze'),
  },
]

export const BENEFITS = [
  { title: 'On your schedule', body: 'Tell us when you want to leave. We plan the route, the crew and the details around you.' },
  { title: 'Private terminals', body: 'Skip the crowds. Drive up, meet your crew and board in minutes.' },
  { title: 'A dedicated crew', body: 'The same calm, attentive team looks after you from the first call to the final landing.' },
  { title: 'Your cabin, your way', body: 'Dining, lighting and quiet hours, set up before you board.' },
  { title: 'One clear price', body: 'A single quote covering the whole trip, agreed before you fly.' },
]

export const OWNERSHIP = [
  {
    id: 'cockpit',
    label: 'Flight deck · Pearl',
    title: 'Ownership, without the overhead.',
    body: 'We look after crew, maintenance and scheduling, so owning an aircraft feels as simple as flying in one.',
    ...media('own-cockpit'),
  },
  {
    id: 'engine',
    label: 'Powerplant · Champagne bronze',
    title: 'Built around how you travel.',
    body: 'Choose the finish and the cabin layout. We manage everything from delivery onward.',
    ...media('own-engine'),
  },
  {
    id: 'cabin',
    label: 'Cabin line · Deep navy',
    title: 'A cabin that is yours alone.',
    body: 'Materials, lighting and quiet, all specified by you and finished by hand.',
    ...media('own-cabin'),
  },
  {
    id: 'tail',
    label: 'Empennage · Brushed silver',
    title: 'Value that holds.',
    body: 'A clear plan for the whole life of your aircraft, from its first flight to its eventual sale.',
    ...media('own-tail'),
  },
  {
    id: 'nose',
    label: 'Nose · Obsidian black',
    title: 'Fractional or full.',
    body: 'Own a share or the whole aircraft. Either way, it is ready when you are.',
    ...media('own-nose'),
  },
  {
    id: 'planform',
    label: 'Planform · Pearl',
    title: 'One call. Any runway.',
    body: 'One dedicated contact for every trip, in every season.',
    ...media('own-planform'),
  },
]

export const INTERESTS = ['Charter', 'Ownership', 'General Inquiry']

export const SECTIONS = [
  { id: 'aircraft', label: 'Aircraft' },
  { id: 'charter', label: 'Charter' },
  { id: 'ownership', label: 'Ownership' },
  { id: 'contact', label: 'Contact' },
]
