// Davy Jones' Locker: the chest, the seabed under its window and a file on its way down.
import { at, box, p, r, sea } from './gull'

const DEEP = '#0a3c68', SAND = '#d8c080', WOOD = '#a06a30', PLANK = '#c89050', GOLD = '#e8b820', FOAM = '#cfeaff'

const book = (x: number, y: number, c: string) => box(x, y, 7, 9, c) + r(x + 2, y + 1, 1, 7, '#fff')
/** On the icons' 32px grid. Open, with books showing, when the Locker holds something. */
export const chest = (open: boolean) => (open
  ? p('5,13 7,4 25,4 27,13', WOOD) + r(9, 6, 14, 2, PLANK) + r(6, 13, 20, 4, '#000') + book(9, 7, '#000080') + book(17, 8, '#800000')
  : p('4,15 6,8 11,6 21,6 26,8 28,15', WOOD) + r(9, 8, 14, 2, PLANK)) +
  box(4, 15, 24, 13, WOOD) + r(5, 19, 22, 1, '#000') + r(8, 16, 2, 11, GOLD) + r(22, 16, 2, 11, GOLD) + box(13, 17, 6, 7, GOLD) + r(15, 19, 2, 3, '#000')

const weed = (x: number, y: number, h: number) => Array.from({ length: h }, (_, i) => r(x + ((i >> 1) % 2) * 2, y - i * 3, 3, 3, '#108040')).join('')
const bubble = (x: number, y: number, d: number) => `<rect x="${x}" y="${y}" width="${d}" height="${d}" fill="none" stroke="${FOAM}"/>`
const fish = (x: number, y: number, c: string, facing: 1 | -1) => `<g transform="translate(${x} ${y}) scale(${facing} 1)">` +
  p('0,3 4,0 10,0 13,3 10,6 4,6', c) + p('13,3 17,0 17,6', c) + r(3, 2, 1, 1, '#000') + '</g>'

/** A picture for CSS to lay behind the window's files. */
const picture = (w: number, h: number, art: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" shape-rendering="crispEdges">${art}</svg>`)}")`

/** Repeated along the bottom of the window. */
export const SEABED = picture(46, 20, r(0, 6, 46, 14, SAND) + r(5, 11, 3, 2, '#a89050') + r(28, 15, 3, 2, '#a89050'))
/** The closed chest, with room around it for the message. */
export const RESTING = picture(360, 150, at(152, 82, 1.8, chest(false)) + weed(60, 138, 14) + weed(78, 138, 8) + weed(300, 138, 11) +
  fish(70, 40, '#f0a020', 1) + fish(300, 62, '#e0e0e0', -1) + bubble(178, 62, 6) + bubble(188, 42, 4) + bubble(176, 24, 3))
/** The open chest in the corner, under the files. */
export const HOLDING = picture(140, 56, at(80, 8, 1.4, chest(true)) + weed(20, 50, 9) + weed(36, 50, 5) + weed(128, 50, 7) + bubble(70, 14, 5))

/** A file dropping into the chest, on a 320 by 90 grid. */
export const SINKING = r(0, 0, 320, 26, '#70c8f0') + sea(0, 320, 26, 40) + r(0, 66, 320, 24, DEEP) +
  `<path d="M56 16Q190 -6 270 54" fill="none" stroke="${FOAM}" stroke-dasharray="3 4"/>` + box(33, 4, 15, 22, '#fff') + box(36, 8, 9, 13, '#000080') +
  at(256, 46, 1.3, chest(true)) + `<g class="sinking">${at(115, 24, 1, `<g transform="rotate(30 14 17)">${box(8, 6, 14, 20, '#000080')}${r(11, 10, 7, 2, '#ff0')}</g>`)}</g>`
