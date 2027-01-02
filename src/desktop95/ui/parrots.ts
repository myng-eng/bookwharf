// The parrots, one for each language but English. Each is one base bird on a 32px grid with its own
// tail, crest and beak, six colour spots taken from its flag, a name that puns on the language and an origin.

export type Tail = 'short' | 'long' | 'fork' | 'fan'
export type Crest = 'none' | 'tuft' | 'mohawk' | 'curl'
export type Beak = 'hook' | 'big' | 'tiny'
export interface Parrot {
  name: string
  tail: Tail
  crest: Crest
  beak: Beak
  /** Colours of the spots, in the order of SPOTS. */
  colours: string[]
}
const SPOTS = ['head', 'body', 'wing', 'belly', 'cheek', 'tip', 'bill', 'face'] as const
export type Slot = (typeof SPOTS)[number] | 'line' | 'eye' | 'foot' | 'perch'

/** head body wing belly cheek tip, then bill and the patch round the eye. */
const bird = (name: string, tail: Tail, crest: Crest, beak: Beak, colours: string): Parrot => {
  const [head, body, wing, belly, cheek, tip, bill = '#e8b04a', face = '#fff'] = colours.split(' ')
  return { name, tail, crest, beak, colours: [head, body, wing, belly, cheek, tip, bill, face] }
}

export const PARROTS: Record<string, Parrot> = {
  ar: bird('Abjad Abby', 'short', 'none', 'hook', '#006c35 #006c35 #004d26 #e8f5ec #ffffff #ffffff'),
  bn: bird('Bangla Bill', 'short', 'none', 'big', '#006a4e #006a4e #f42a41 #2e8b6e #f42a41 #f42a41'),
  cs: bird('Czech Mate', 'short', 'none', 'tiny', '#ffffff #11457e #d7141a #ffffff #11457e #d7141a #e8b04a #dbe7ff'),
  da: bird('Danny Pastry', 'short', 'tuft', 'hook', '#c8102e #c8102e #9b0c23 #ffffff #ffffff #ffffff'),
  de: bird('Umlaura', 'short', 'tuft', 'big', '#404040 #404040 #dd0000 #ffce00 #ffce00 #ffce00 #e8a33d'),
  el: bird('Alpha Polly', 'short', 'tuft', 'tiny', '#0d5eaf #0d5eaf #ffffff #cfe3fa #ffffff #ffffff'),
  es: bird('Señor Squawk', 'long', 'none', 'big', '#f1bf00 #f1bf00 #aa151b #ffdc4a #aa151b #aa151b #d9d2c3'),
  fa: bird('Farsight', 'short', 'mohawk', 'hook', '#239f40 #ffffff #239f40 #ffffff #da0000 #da0000'),
  fi: bird('Finn Feather', 'short', 'mohawk', 'big', '#ffffff #ffffff #003580 #e6ecf7 #003580 #003580 #e8b04a #dbe7ff'),
  fr: bird("Pierre O'Quet", 'long', 'mohawk', 'hook', '#0055a4 #0055a4 #003a73 #ffffff #ef4135 #ef4135 #f2c14e'),
  he: bird('Al Eph', 'short', 'mohawk', 'tiny', '#ffffff #ffffff #0038b8 #dde5fb #0038b8 #0038b8 #e8b04a #dbe7ff'),
  hi: bird('Deva Naga', 'short', 'curl', 'hook', '#ff9933 #138808 #0f6e06 #ffffff #000080 #ff9933'),
  hu: bird('Hungry Polly', 'short', 'curl', 'big', '#ce2939 #477050 #355a3e #ffffff #ce2939 #ce2939'),
  id: bird('Indie', 'short', 'curl', 'tiny', '#ff0000 #ff0000 #c40000 #ffffff #ffffff #ffffff'),
  is: bird('Bjorn Beak', 'long', 'none', 'hook', '#02529c #02529c #dc1e35 #ffffff #ffffff #dc1e35'),
  it: bird('Bella Beak', 'long', 'none', 'tiny', '#009246 #009246 #ce2b37 #ffffff #ce2b37 #ffffff'),
  ja: bird('Konni-chirp', 'fan', 'curl', 'tiny', '#f4f4f4 #f4f4f4 #d8d8d8 #ffffff #bc002d #bc002d #e8b04a #ffd7df'),
  ko: bird('Hangully', 'fork', 'none', 'hook', '#f4f4f4 #f4f4f4 #0047a0 #ffffff #cd2e3a #404040 #f2c14e #dbe7ff'),
  nl: bird('Double Dutch', 'long', 'tuft', 'big', '#ff7f00 #ae1c28 #21468b #ffffff #ff7f00 #ffffff'),
  no: bird('Nora Way', 'long', 'tuft', 'tiny', '#ba0c2f #ba0c2f #00205b #ffffff #ffffff #00205b'),
  pl: bird('Pollski', 'long', 'mohawk', 'big', '#ffffff #dc143c #b01030 #ffffff #dc143c #ffffff #e8b04a #ffd7df'),
  pt: bird('Porto Polly', 'long', 'mohawk', 'tiny', '#006600 #ff0000 #006600 #ff4d4d #ffcc00 #ffcc00'),
  ro: bird('Romeo', 'long', 'curl', 'hook', '#002b7f #fcd116 #ce1126 #fcd116 #ce1126 #002b7f'),
  ru: bird('Cyril', 'fork', 'curl', 'hook', '#ffffff #0039a6 #d52b1e #ffffff #0039a6 #d52b1e #c9a26b #dbe7ff'),
  sv: bird('Sven Squawk', 'long', 'curl', 'big', '#006aa7 #006aa7 #fecc00 #3d8fc4 #fecc00 #fecc00'),
  th: bird('Thai-phoon', 'long', 'curl', 'tiny', '#2d2a4a #a51931 #2d2a4a #ffffff #f4f5f8 #a51931'),
  tr: bird('Turk Quoise', 'fork', 'none', 'big', '#30d5c8 #30d5c8 #e30a17 #a8f0ea #ffffff #e30a17'),
  uk: bird('Ukie Dokie', 'fork', 'tuft', 'hook', '#0057b7 #0057b7 #003f87 #ffd700 #ffd700 #ffd700'),
  ur: bird('Ur-Duke', 'fork', 'mohawk', 'hook', '#01411c #01411c #ffffff #2e6b47 #ffffff #ffffff'),
  vi: bird('Phở-lly', 'long', 'tuft', 'hook', '#da251d #da251d #a51912 #ff5a3c #ffde00 #ffde00 #f4a300 #ffde00'),
  'zh-Hans': bird('Simon Plified', 'fan', 'mohawk', 'big', '#de2910 #de2910 #ffde00 #f0603a #ffde00 #ffde00 #c98500'),
  'zh-Hant': bird('Trudy Tional', 'fan', 'tuft', 'hook', '#000095 #fe0000 #000095 #ffffff #ffffff #fe0000'),
}

export const SIZE = 32
type Shape = (x: number, y: number) => boolean
// A pixel belongs to a shape when its centre does.
const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
const poly = (points: string): Shape => {
  const at = points.split(' ').map((p) => p.split(',').map(Number))
  return (x, y) => at.reduce((inside, [a, b], i) => {
    const [c, d] = at[(i || at.length) - 1]
    return (b > y + 0.5) !== (d > y + 0.5) && x + 0.5 < ((c - a) * (y + 0.5 - b)) / (d - b) + a ? !inside : inside
  }, false)
}

// Every part stays within 1 to 31, which leaves a pixel for its outline.
const TAILS: Record<Tail, string[]> = {
  short: ['8,21 13,23 9,29 6,28'],
  long: ['8,20 13,23 6,31 2,31'],
  fork: ['8,20 11,22 3,30 2,27', '10,22 13,24 9,31 7,31'],
  fan: ['9,20 14,23 11,30 8,31 5,30 2,28 1,25'],
}
const CRESTS: Record<Crest, string[]> = {
  none: [],
  tuft: ['15,5 13,1 18,3', '18,4 19,1 21,4'],
  mohawk: ['12,7 11,3 14,3 14,1 18,2 20,1 22,4 17,5'],
  curl: ['18,5 14,2 16,1 22,1 23,3 20,3 20,2 18,2 21,5'],
}
const BEAKS: Record<Beak, string> = {
  hook: '22,7 27,8 28,11 27,14 25,12 22,12',
  // Starts past the eye.
  big: '23,6 28,7 31,11 29,16 26,13 23,13',
  tiny: '23,8 26,9 26,12 24,11 23,11',
}

/** The bird as rows of pixels, facing right on its perch. */
export function pixels({ tail, crest, beak }: Pick<Parrot, 'tail' | 'crest' | 'beak'>): (Slot | null)[][] {
  const grid: (Slot | null)[][] = Array.from({ length: SIZE }, () => Array<Slot | null>(SIZE).fill(null))
  /** Paints a shape, first ringing it with an outline unless it is only a marking. */
  const paint = (shape: Shape, slot: Slot, outline = true) => {
    const cells: [number, number][] = []
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (shape(x, y)) cells.push([x, y])
    if (outline) for (const [x, y] of cells) for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (grid[b]?.[a] !== undefined) grid[b][a] = 'line'
    for (const [x, y] of cells) grid[y][x] = slot
  }
  const tails = TAILS[tail].map(poly)
  for (const t of tails) paint(t, 'body')
  paint((x, y) => y >= (tail === 'short' ? 26 : 28) && tails.some((t) => t(x, y)), 'tip', false)
  const body = ellipse(15, 19, 7.2, 8), breast = ellipse(19, 20.5, 4.2, 6)
  paint(body, 'body')
  paint((x, y) => breast(x, y) && body(x, y), 'belly', false)
  paint(ellipse(18, 10, 7, 6.5), 'head')
  for (const c of CRESTS[crest]) paint(poly(c), 'cheek')
  paint(ellipse(12.5, 19, 4, 6), 'wing')
  paint(poly('9,21 16,21 10,27'), 'wing', false)
  paint((x, y) => (y === 21 || y === 23) && x >= 10 && x <= 13, 'tip', false)
  paint(ellipse(20.5, 9.5, 3.2, 3), 'face', false)
  paint((x, y) => (x === 19 || x === 20) && (y === 13 || y === 14), 'cheek', false)
  paint(poly(BEAKS[beak]), 'bill')
  paint((x, y) => (x === 20 || x === 21) && (y === 8 || y === 9), 'line', false)
  grid[8][21] = 'eye'
  paint((x, y) => y >= 28 && y <= 29 && x >= 9 && x <= 27, 'perch')
  for (const x of [14, 15, 19, 20]) grid[27][x] = grid[28][x] = 'foot'
  return grid
}

const FIXED = { line: '#000', eye: '#fff', foot: '#808080', perch: '#8a5a2b' }
export const colourOf = (parrot: Parrot, slot: Slot) => (slot in FIXED ? FIXED[slot as keyof typeof FIXED] : parrot.colours[SPOTS.indexOf(slot as (typeof SPOTS)[number])])
