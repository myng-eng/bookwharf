// Dragnet's net, and the three moments of a haul its wizard shows, each on a 300 by 90 grid.
import { SKY, at, box, cloud, p, r, sea } from './gull'

const ROPE = '#c8a060'
const line = (d: string, c = ROPE, w = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`
const book = (x: number, y: number, c: string) => box(x, y, 7, 9, c) + r(x + 2, y + 1, 1, 7, '#fff')

/** On the icons' 32px grid: empty and open to the water, or full of books. */
export const net = (full: boolean) => (full
  ? p('16,3 27,11 30,21 25,29 7,29 2,21 5,11', '#e8d8a8', 'none') +
    book(7, 18, '#000080') + book(14, 19, '#800000') + book(20, 17, '#008000') + book(11, 11, '#808000') + book(17, 10, '#800080')
  : line('M2 21Q16 34 30 21M9 27L16 3L23 27M16 3V29')) +
  line('M16 3L5 11L2 21L7 29H25L30 21L27 11Z', ROPE, 2) + line('M5 11L25 29M2 21L12 29M9 8L30 21M27 11L7 29M30 21L20 29M23 8L2 21') +
  r(14, 1, 4, 4, '#000') + r(15, 2, 2, 2, '#e8b820')

const boat = p('2,22 30,22 26,29 7,29', '#800000') + r(15, 4, 2, 18, '#000') + p('17,5 27,19 17,19', '#fff') + p('15,7 7,19 15,19', '#fff')
const fish = (x: number, y: number, c: string, facing: 1 | -1) => `<g transform="translate(${x} ${y}) scale(${facing} 1)">` +
  p('0,3 4,0 10,0 13,3 10,6 4,6', c) + p('13,3 17,0 17,6', c) + r(3, 2, 1, 1, '#000') + '</g>'
const water = (sky: number) => r(0, 0, 300, sky, SKY) + sea(0, 300, sky, 90 - sky)

/** The boat trails an empty net. */
export const TRAWLING = water(46) + cloud(30, 8) + cloud(220, 14) + at(30, 16, 1.3, boat) + line('M68 46Q120 52 176 56') + line('M68 46Q130 70 190 82') +
  at(168, 52, 1.2, net(false)) + fish(232, 66, '#f0a020', -1) + fish(110, 74, '#e0e0e0', 1)
/** The net goes down. */
export const CASTING = water(36) + cloud(200, 10) + at(20, 6, 1.3, boat) + line('M58 36Q110 30 150 46') +
  `<g class="casting">${at(132, 42, 1.3, net(false))}</g>` + fish(230, 66, '#f0a020', 1) + fish(60, 68, '#e0e0e0', -1)
/** The full net is hoisted out. */
export const HAULED = water(66) + cloud(230, 10) + r(150, 4, 4, 66, '#a06a30') + r(96, 4, 58, 4, '#a06a30') + line('M110 8V16', '#000') +
  at(86, 14, 1.5, net(true)) + at(186, 30, 1.3, boat) + r(118, 66, 1, 6, '#cfeaff') + r(104, 64, 1, 5, '#cfeaff')
