// Every icon is drawn for this app. None is taken from Microsoft. Those shown at 32px are in large.ts; these are
// the plainer 16px ones, drawn on the same grid, and stand in for a large one that is not drawn yet.
import { contents } from '../core/files'
import { at, box, flying, p, r } from './gull'
import { chest } from './locker'
import { LARGE } from './large'
import { net } from './net'
import { SOLID } from './pixel'
import { Bitmap } from './Pixels'
import { useStore } from '../core/store'
const K = '#000', W = '#fff', G = '#c0c0c0', D = '#808080', Y = '#ffff00', O = '#808000', N = '#000080', B = '#0000ff', R = '#ff0000', T = '#008080', Gn = '#008000'
const page = p('6.5,1.5 20.5,1.5 26.5,7.5 26.5,30.5 6.5,30.5', W) + p('20.5,1.5 20.5,7.5 26.5,7.5', G) + r(27, 9, 1, 23, D) + r(8, 31, 20, 1, D)
const folder = p('2.5,27.5 2.5,8.5 4.5,6.5 12.5,6.5 14.5,9.5 28.5,9.5 28.5,27.5', '#f0e070', O) + r(3, 11, 25, 1, W) + r(3, 11, 1, 16, W) + r(3, 27, 27, 1, K) + r(29, 10, 1, 18, K)

const floppy = r(2, 2, 28, 28, K) + r(4, 4, 24, 24, N) + r(8, 4, 16, 10, W) + r(10, 18, 14, 10, G) + r(18, 20, 4, 6, K)

/** Art drawn pixel by pixel on a 16px grid, as runs of one colour on the 32px one. */
const pixels = (rows: string[], inks: Record<string, string>) => rows.map((row, y) =>
  [...row.matchAll(/([^.])\1*/g)].map((run) => r(run.index * 2, y * 2, run[0].length * 2, 2, inks[run[1]])).join('')).join('')

const ICONS = {
  computer: box(5, 2, 22, 18, G) + box(8, 5, 16, 12, T) + r(9, 6, 14, 1, K) + box(11, 20, 10, 3, G) + box(2, 23, 28, 7, G) + r(5, 26, 10, 1, D) + r(23, 26, 3, 2, Gn),
  folder,
  up: folder + p('15.5,13.5 21.5,19.5 17.5,19.5 17.5,24.5 13.5,24.5 13.5,19.5 9.5,19.5', W),
  // Davy Jones' Locker, closed when empty. `chest` is the same one holding something.
  bin: chest(false),
  chest: chest(true),
  bk: page + box(10, 9, 13, 17, N) + r(12, 10, 1, 15, B) + r(14, 13, 7, 2, Y) + r(14, 17, 5, 1, W) + r(11, 24, 11, 1, W),
  awd: page + p('16.5,8.5 18.5,12.5 23.5,13.5 19.5,16.5 20.5,21.5 16.5,18.5 12.5,21.5 13.5,16.5 9.5,13.5 14.5,12.5', Y, O) + p('12.5,21.5 15.5,20.5 14.5,28.5 13.5,26.5 11.5,27.5', R) + p('17.5,20.5 20.5,21.5 21.5,27.5 19.5,26.5 18.5,28.5', R),
  programs: folder + box(12, 13, 18, 15, W) + r(13, 14, 16, 3, N) + r(15, 20, 3, 3, R) + r(20, 20, 3, 3, Gn) + r(25, 20, 3, 3, B),
  documents: p('9.5,2.5 22.5,2.5 27.5,7.5 27.5,25.5 9.5,25.5', W) + p('4.5,7.5 17.5,7.5 22.5,12.5 22.5,30.5 4.5,30.5', W) + r(7, 14, 12, 1, B) + r(7, 18, 12, 1, B) + r(7, 22, 12, 1, B) + r(7, 26, 8, 1, B),
  settings: box(3, 5, 26, 20, G) + r(5, 8, 22, 2, D) + r(5, 14, 22, 2, D) + r(5, 20, 22, 2, D) + box(8, 6, 4, 6, R) + box(18, 12, 4, 6, B) + box(12, 18, 4, 6, Gn) + r(7, 26, 18, 3, D),
  find: `<circle cx="13" cy="12" r="8" fill="#aee" stroke="#000" stroke-width="2"/>` + r(9, 8, 4, 2, W) + p('17.5,19.5 20.5,16.5 29.5,26.5 26.5,29.5', O),
  // Help's books, closed and open, and the page of a topic.
  helpbook: box(6, 4, 21, 25, '#800080') + r(8, 6, 2, 21, G) + r(13, 9, 11, 3, Y),
  helpopen: p('1.5,7.5 15.5,10.5 29.5,7.5 29.5,25.5 15.5,28.5 1.5,25.5', '#800080') + p('4.5,8.5 15.5,11.5 15.5,25.5 4.5,22.5', W) + p('26.5,8.5 15.5,11.5 15.5,25.5 26.5,22.5', W),
  topic: page + p('12.5,11.5 20.5,11.5 21.5,14.5 18.5,18.5 18.5,21.5 15.5,21.5 15.5,17.5 18.5,14.5 15.5,14.5 15.5,16.5 12.5,16.5', N) + r(15, 24, 4, 3, N),
  // A light bulb, for the Welcome window's tip.
  tip: p('11.5,3.5 20.5,3.5 25.5,8.5 25.5,15.5 20.5,20.5 20.5,23.5 11.5,23.5 11.5,20.5 6.5,15.5 6.5,8.5', Y) + r(11, 8, 3, 5, W) + box(11, 23, 10, 4, G) + r(13, 28, 6, 2, D),
  help: box(6, 3, 21, 26, '#800080') + r(8, 4, 2, 24, G) + p('13.5,9.5 21.5,9.5 22.5,12.5 19.5,16.5 19.5,19.5 16.5,19.5 16.5,15.5 19.5,12.5 16.5,12.5 16.5,14.5 13.5,14.5', Y) + r(16, 22, 4, 3, Y),
  run: box(2, 10, 20, 17, W) + r(3, 11, 18, 4, N) + p('14.5,8.5 22.5,8.5 22.5,3.5 30.5,11.5 22.5,19.5 22.5,14.5 14.5,14.5', Y),
  shutdown: box(4, 4, 22, 17, G) + box(7, 7, 16, 11, N) + box(11, 21, 8, 3, G) + box(3, 24, 26, 5, G) + p('20.5,14.5 30.5,24.5 26.5,28.5 16.5,18.5', R),
  network: box(2, 3, 16, 13, G) + box(4, 5, 12, 9, T) + box(14, 14, 16, 13, G) + box(16, 16, 12, 9, T) + r(8, 16, 2, 8, K) + r(8, 23, 6, 2, K),
  drive: box(2, 12, 28, 11, G) + r(4, 14, 24, 1, W) + r(5, 19, 14, 1, D) + r(23, 18, 4, 2, Gn),
  terminal: box(3, 5, 26, 22, G) + r(5, 10, 22, 15, K) + r(7, 13, 2, 2, W) + r(9, 15, 2, 2, W) + r(7, 17, 2, 2, W) + r(13, 19, 6, 2, W),
  explorer: folder + `<circle cx="19" cy="18" r="6" fill="#aee" stroke="#000" stroke-width="2"/>` + p('22.5,23.5 24.5,21.5 30.5,27.5 28.5,29.5', B),
  app: box(3, 5, 26, 22, W) + r(4, 6, 24, 5, N) + r(6, 14, 16, 1, D) + r(6, 18, 20, 1, D) + r(6, 22, 12, 1, D),
  cpanel: folder + box(13, 14, 17, 14, G) + r(15, 17, 13, 1, D) + r(15, 22, 13, 1, D) + box(17, 15, 3, 5, R) + box(23, 20, 3, 5, B),
  backup: box(3, 8, 26, 17, G) + box(7, 11, 18, 6, W) + r(10, 13, 3, 3, K) + r(19, 13, 3, 3, K) + r(10, 20, 12, 3, D) + p('12.5,1.5 19.5,1.5 19.5,6.5 23.5,6.5 16,13.5 8.5,6.5 12.5,6.5', Y),
  globe: `<circle cx="16" cy="16" r="12" fill="#0080ff" stroke="#000"/>` + p('8.5,9.5 15.5,7.5 17.5,12.5 13.5,15.5 14.5,21.5 10.5,19.5', Gn) + p('20.5,13.5 26.5,12.5 26.5,20.5 21.5,23.5', Gn),
  // A gull over the world.
  courier: `<circle cx="13" cy="19" r="11.5" fill="#0080ff" stroke="#000"/>` + p('5.5,15.5 11.5,11.5 14.5,16.5 10.5,19.5 12.5,26.5 7.5,23.5', Gn) + p('16.5,23.5 21.5,20.5 21.5,26.5 17.5,28.5', Gn) + at(7, 0, 0.75, flying(false)),
  // A folded map and a spyglass.
  bindery: p('2.5,6.5 11.5,3.5 20.5,6.5 29.5,3.5 29.5,24.5 20.5,27.5 11.5,24.5 2.5,27.5', '#f0e0b0') + r(11, 4, 1, 20, '#c8a060') + r(20, 7, 1, 20, '#c8a060') + r(5, 21, 2, 1, K) + r(8, 18, 2, 1, K) + r(13, 16, 2, 1, K) + r(16, 13, 2, 1, K) + p('22.5,8.5 24.5,10.5 26.5,8.5 26.5,9.5 25.5,11.5 26.5,13.5 24.5,12.5 22.5,13.5 23.5,11.5', R) + p('12.5,27.5 15.5,30.5 24.5,21.5 21.5,18.5', '#e8b820') + p('21.5,17.5 25.5,21.5 30.5,17.5 26.5,13.5', '#a07010') + r(27, 16, 2, 2, '#aee'),
  // A parrot's head, talking.
  phrasebook: p('2.5,31.5 2.5,15.5 4.5,9.5 9.5,6.5 15.5,6.5 19.5,10.5 19.5,18.5 15.5,22.5 17.5,31.5', R) + p('2.5,31.5 2.5,21.5 8.5,23.5 10.5,31.5', B) + `<circle cx="13" cy="13" r="4" fill="#fff"/>` + r(13, 11, 2, 3, K) + p('17.5,10.5 23.5,11.5 26.5,15.5 25.5,22.5 22.5,18.5 17.5,18.5', '#f0a020') + p('18.5,1.5 30.5,1.5 30.5,8.5 24.5,8.5 21.5,11.5 22.5,8.5 18.5,8.5', W) + r(21, 4, 2, 2, K) + r(24, 4, 2, 2, K) + r(27, 4, 2, 2, K),
  // A hull under a magnifying glass.
  inspection: p('2.5,10.5 29.5,10.5 24.5,23.5 7.5,23.5', '#800000') + r(6, 14, 20, 1, O) + r(8, 18, 16, 1, O) + r(2, 27, 28, 2, B) + `<circle cx="19" cy="15" r="7" fill="#aee" stroke="#000" stroke-width="2"/>` + p('23.5,21.5 25.5,19.5 31.5,26.5 29.5,28.5', D),
  // A monitor showing a wave under a sun.
  display: box(3, 4, 26, 19, G) + box(6, 7, 20, 13, '#008080') + r(19, 9, 4, 3, Y) + r(7, 15, 18, 4, B) + r(9, 14, 4, 1, B) + r(18, 14, 4, 1, B) + r(13, 23, 6, 2, D) + box(9, 25, 14, 3, G),
  // A bound ledger with ruled columns.
  ledger: box(4, 3, 24, 26, '#800000') + r(8, 6, 17, 20, W) + r(9, 10, 15, 1, B) + r(9, 14, 15, 1, B) + r(9, 18, 15, 1, B) + r(9, 22, 15, 1, B) + r(18, 7, 1, 18, R),
  // The tabs of Pollyglot.
  speech: pixels([
    '................',
    '..kkkkkkkkkk....',
    '.kwwwwwwwwwwk...',
    '.kwbbbbbbwwwk...',
    '.kwwwwwwwwwwk...',
    '.kwbbbbbbbbwk...',
    '.kwwwwwwwwwwk...',
    '..kkkwwkkkkk....',
    '....kwk.........',
    '....kk..........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ], { k: K, w: W, b: N }),
  world: pixels([
    '................',
    '....kkkkkkkk....',
    '...kkuuuccukk...',
    '..kueeeucueeuk..',
    '.kkeeeeeuuueekk.',
    '.kueeeeuuueeeuk.',
    '.kcueeuuuuuueek.',
    '.kcuueeuuuuuuuk.',
    '.kuuuueeeuuuuuk.',
    '.kuuuueeeuueeuk.',
    '.kuuuuueeuuueuk.',
    '.kkuuuueuuuuukk.',
    '..kuuuuuuuuuuk..',
    '...kkuuuuuukk...',
    '....kkkkkkkk....',
    '................',
  ], { k: K, u: '#0050d0', e: '#00a000', c: '#80c0ff' }),
  home: p('16,3 30,16 2,16', R) + box(6, 15, 20, 15, W) + box(13, 20, 6, 10, O) + box(8, 18, 4, 4, T) + box(20, 18, 4, 4, T),
  package: p('3.5,10.5 16,4.5 28.5,10.5 16,16.5', '#e0b060') + p('3.5,10.5 16,16.5 16,29.5 3.5,23.5', '#b08040') + p('28.5,10.5 16,16.5 16,29.5 28.5,23.5', '#c89850') + p('8.5,8 21,14 21,19 18,17.5 18,15.5 6,9.5', Y),
  clipper: net(true),
  ship: r(15, 3, 2, 19, K) + p('17.5,5.5 27.5,18.5 17.5,18.5', W) + p('14.5,7.5 6.5,18.5 14.5,18.5', W) + p('2.5,22.5 29.5,22.5 25.5,28.5 7.5,28.5', '#800000') + r(2, 30, 28, 1, B),
  // The tray's floppy disk, marked with how far saving has got.
  diskLocal: floppy,
  diskPending: floppy + r(16, 16, 16, 16, Y) + r(18, 22, 4, 4, K) + r(26, 22, 4, 4, K),
  diskSaving: floppy + r(16, 16, 16, 16, W) + p('24,18 30,26 26,26 26,32 22,32 22,26 18,26', N),
  diskSaved: floppy + r(16, 16, 16, 16, Gn) + p('18,24 21,21 23,23 27,19 30,22 23,29', W),
  diskOffline: floppy + r(16, 16, 16, 16, D) + r(20, 22, 8, 4, W),
  diskError: floppy + r(16, 16, 16, 16, R) + p('18,21 21,18 24,21 27,18 30,21 27,24 30,27 27,30 24,27 21,30 18,27 21,24', W),
}
export type IconName = keyof typeof ICONS

/** The later icons, drawn with slopes and curves, are painted down to bitmaps in the 16 colours. */
const PAINTED: IconName[] = ['courier', 'bindery', 'phrasebook', 'clipper', 'bin', 'chest']
const svg = (art: string, size: 16 | 32) => <svg className="ico" width={size} height={size} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />
function Drawn({ name, size }: { name: IconName; size: 16 | 32 }) {
  if (size === 32 && name in LARGE) return svg(LARGE[name as keyof typeof LARGE].art, size)
  if (PAINTED.includes(name)) return <Bitmap className="ico" width={size} height={size} inks={SOLID} layer={{ art: ICONS[name], view: [0, 0, 32, 32] }} />
  return svg(ICONS[name], size)
}

/** The Locker's chest opens when it holds something. */
function Locker({ size }: { size: 16 | 32 }) {
  const { data } = useStore()
  return <Drawn name={contents('bin', data).length ? 'chest' : 'bin'} size={size} />
}

export const Icon = ({ name, size = 32 }: { name: IconName; size?: 16 | 32 }) =>
  (name === 'bin' ? <Locker size={size} /> : <Drawn name={name} size={size} />)

// Toolbar and title bar symbols, on their own smaller grids.
const t = (d: string) => <svg width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" dangerouslySetInnerHTML={{ __html: d }} />
export const TOOLS = {
  cut: t('<path d="M4 1h2v5h1v2h2V6h1V1h2v6h-2v2h1v1h2v1h1v3h-1v1H9v-1H8v-4v4H7v1H4v-1H3v-3h1v-1h2V9h1V7H4zM4 11v3h2v-3zM10 11v3h2v-3z"/>'),
  copy: t('<path fill="#fff" stroke="#000" d="M1.5 1.5h6l2 2v7h-8z"/><path fill="#fff" stroke="#000080" d="M6.5 5.5h6l2 2v7h-8z"/><path stroke="#000080" d="M8 9.5h5M8 11.5h5"/>'),
  paste: t('<path fill="#808000" stroke="#000" d="M1.5 2.5h11v12h-11z"/><path fill="#c0c0c0" stroke="#000" d="M4.5 1.5h5v3h-5z"/><path fill="#fff" stroke="#000080" d="M6.5 6.5h6l2 2v7h-8z"/>'),
  undo: t('<path fill="#000080" d="M2 4h1v2h1V5h2V4h5v1h2v2h1v5h-2V8h-1V7h-1V6H7v1H6v1h2v1H2z"/>'),
  delete: t('<path d="M2 3h3l3 3 3-3h3v1l-4 4 4 4v1h-3l-3-3-3 3H2v-1l4-4-4-4z"/>'),
  properties: t('<path fill="#fff" stroke="#000" d="M2.5 1.5h11v13h-11z"/><path stroke="#000080" d="M4 4.5h2M4 8.5h2M4 12.5h2"/><path stroke="#000" d="M8 4.5h4M8 8.5h4M8 12.5h4"/>'),
  large: t('<path fill="#000080" d="M2 2h5v4H2zM9 2h5v4H9zM2 9h5v4H2zM9 9h5v4H9z"/><path d="M2 7h5v1H2zM9 7h5v1H9zM2 14h5v1H2zM9 14h5v1H9z"/>'),
  small: t('<path fill="#000080" d="M1 3h3v3H1zM9 3h3v3H9zM1 9h3v3H1zM9 9h3v3H9z"/><path d="M5 4h3v1H5zM13 4h3v1h-3zM5 10h3v1H5zM13 10h3v1h-3z"/>'),
  list: t('<path fill="#000080" d="M2 2h3v3H2zM2 7h3v3H2zM2 12h3v3H2z"/><path d="M6 3h7v1H6zM6 8h7v1H6zM6 13h7v1H6z"/>'),
  details: t('<path fill="#000080" d="M1 3h3v2H1zM1 7h3v2H1zM1 11h3v2H1z"/><path d="M5 4h3v1H5zM9 4h3v1H9zM13 4h2v1h-2zM5 8h3v1H5zM9 8h3v1H9zM13 8h2v1h-2zM5 12h3v1H5zM9 12h3v1H9zM13 12h2v1h-2z"/>'),
}
const glyph = (w: number, h: number, d: string) => <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true"><path d={d} /></svg>
export const GLYPHS = {
  min: glyph(8, 7, 'M0 5h6v2H0z'),
  max: glyph(9, 9, 'M0 0h9v9H0zM1 2v6h7V2z'),
  restore: glyph(9, 9, 'M2 0h7v6H7V5h1V2H3v1H2zM0 3h7v6H0zM1 5v3h5V5z'),
  close: glyph(8, 7, 'M0 0h2l2 2 2-2h2L5 3.500 8 7H6L4 5 2 7H0l3-3.500z'),
}
/** Marks the column a table is sorted by: up for ascending, down for descending. */
export const SortMark = ({ reverse }: { reverse: boolean }) => (
  <svg className="sortmark" width="7" height="4" viewBox="0 0 7 4" shapeRendering="crispEdges" aria-hidden="true"><path d={reverse ? 'M0 0h7L3.5 4z' : 'M3.5 0L7 4H0z'} /></svg>
)
