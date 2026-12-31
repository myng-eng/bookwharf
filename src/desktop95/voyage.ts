// The Chart Room's pictures: how far a book has sailed towards its treasure, the chart it opens with
// and the dock where crates arrive.
import { SKY, at, box, cloud, p, perched, r, sea, ship } from './gull'

const cross = (x: number, y: number) => p([x, y, x + 2, y + 2, x + 4, y, x + 6, y + 2, x + 4, y + 4, x + 6, y + 6, x + 4, y + 8, x + 2, y + 6, x, y + 8, x - 2, y + 6, x, y + 4, x - 2, y + 2].map((v) => v + 0.5).join(' '), '#e02020')
const chest = (x: number, y: number, open: boolean) => box(x, y + 5, 16, 9, '#a06a30') + r(x + 1, y + 8, 14, 1, '#e8b820') +
  (open ? box(x, y - 2, 16, 4, '#a06a30') + r(x + 2, y + 3, 12, 3, '#ffdd00') : box(x, y + 1, 16, 5, '#c89050')) + r(x + 7, y + 7, 2, 3, '#ffdd00')

/** A row of the Home chart, on 100 by 18. The ship makes for the X; the treasure is there once every check is done. */
export const voyage = (done: number, total: number) => r(0, 13, 100, 4, '#1060a0') +
  Array.from({ length: 8 }, (_, i) => r(6 + i * 10, 11, 3, 1, '#808080')).join('') +
  (done === total ? chest(82, 2, true) : cross(88, 5) + at((done / total) * 66, 0, 0.62, ship(0, 0)))

/** The work list's picture, on 124 by 30. The chest opens at the end. */
export const course = (done: number, total: number) => r(0, 0, 124, 30, SKY) + sea(0, 124, 22, 8) +
  chest(104, 9, done === total) + at(2 + (done / total) * 72, 1, 1, ship(0, 0))

const MARK = { done: '<circle cx="8" cy="8" r="6" fill="#000080" stroke="#000"/><path d="M5 8l2 3 4-6" stroke="#fff" stroke-width="2" fill="none"/>', missing: cross(5, 4) }
export const mark = (done: boolean) => MARK[done ? 'done' : 'missing']

const island = (points: string) => p(points, '#d8c080', '#805020')
const ROUTE = [[14, 80], [24, 74], [36, 72], [48, 66], [58, 58], [70, 56], [82, 60], [94, 58], [106, 50], [118, 44], [130, 40]]
const ROSE = '<circle cx="16" cy="16" r="14" fill="#e8b820" stroke="#000"/><circle cx="16" cy="16" r="10.5" fill="#fff" stroke="#000"/>' +
  p('16,6.5 19,16 13,16', '#e02020') + p('16,25.5 19,16 13,16', '#000080') + r(15, 15, 2, 2, '#e8b820')

/** The opening chart, on 180 by 100. */
export const CHART = r(0, 0, 180, 100, '#f0e0b0') + ROUTE.map(([x, y]) => r(x, y, 6, 2, '#805020')).join('') + cross(142, 28) +
  island('8.5,20.5 24.5,12.5 40.5,18.5 46.5,32.5 30.5,38.5 12.5,34.5') + island('120.5,66.5 146.5,60.5 164.5,72.5 154.5,86.5 128.5,84.5') +
  ship(10, 66) + at(150, 2, 0.8, ROSE) +
  '<text x="90" y="24" text-anchor="middle" font-size="17" font-weight="700">Chart Room</text><text x="90" y="92" text-anchor="middle" font-size="8">Where books are charted</text>'

/** The gull waiting on a dock for crates, on 300 by 140. */
export const DOCK = r(0, 0, 300, 140, SKY) + cloud(190, 18) + sea(0, 300, 104, 36) + r(0, 96, 170, 16, '#a06a30') +
  [0, 1, 2, 3, 4].map((i) => r(i * 40, 96, 2, 16, '#704818')).join('') + r(20, 112, 8, 22, '#704818') + r(150, 112, 8, 22, '#704818') +
  at(40, 34, 2, perched) + ship(236, 82)
