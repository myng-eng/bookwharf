// Carrier Gull's gull and the things around it, as SVG drawn on the icons' 32px grid.
export const r = (x: number, y: number, w: number, h: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
export const p = (pts: string, c: string, s = '#000') => `<polygon points="${pts}" fill="${c}" stroke="${s}" stroke-width="1"/>`
export const box = (x: number, y: number, w: number, h: number, c: string) => r(x, y, w, h, '#000') + r(x + 1, y + 1, w - 2, h - 2, c)

const W = '#fff', GREY = '#a8b0b8', K = '#000', YELLOW = '#ffc400', RED = '#e02020', FOOT = '#f08020', WOOD = '#a06a30', PLANK = '#c89050'
const crate = (x: number, y: number) => box(x, y, 11, 9, PLANK) + r(x + 1, y + 4, 9, 1, WOOD) + r(x + 5, y + 1, 1, 7, WOOD)

/** In flight, facing right, with a crate under it or with its feet tucked. */
export const flying = (laden: boolean) => p('13.5,13.5 7.5,2.5 3.5,1.5 8.5,13.5', GREY) + p('3.5,1.5 7.5,2.5 8.5,5.5 5.5,5.5', K) +
  p('1.5,12.5 7.5,13.5 7.5,16.5 1.5,18.5', W) + p('6.5,13.5 11.5,11.5 21.5,11.5 22.5,8.5 26.5,7.5 28.5,10.5 27.5,14.5 21.5,18.5 11.5,18.5', W) +
  p('10.5,13.5 20.5,13.5 14.5,17.5 6.5,21.5', GREY) + r(25, 9, 2, 2, K) + p('28.5,10.5 31.5,12.5 31.5,13.5 27.5,13.5', YELLOW) + r(29, 12, 1, 1, RED) +
  (laden ? r(14, 18, 1, 3, K) + r(18, 18, 1, 3, K) + crate(11, 21) : r(13, 19, 2, 3, FOOT) + r(17, 19, 2, 3, FOOT))

/** Standing on a harbour post, facing right. */
export const perched = box(11, 25, 10, 7, WOOD) + r(13, 27, 1, 4, K) + r(17, 27, 1, 4, K) + r(9, 24, 14, 2, K) + r(10, 24, 12, 1, PLANK) +
  r(13, 20, 2, 4, FOOT) + r(18, 20, 2, 4, FOOT) + p('2.5,19.5 8.5,13.5 10.5,19.5', K) +
  p('7.5,13.5 14.5,11.5 17.5,4.5 23.5,3.5 26.5,6.5 24.5,11.5 23.5,17.5 19.5,21.5 11.5,20.5', W) +
  p('8.5,13.5 17.5,13.5 20.5,16.5 13.5,18.5 4.5,19.5', GREY) + r(21, 6, 2, 2, K) +
  p('26.5,6.5 31.5,8.5 31.5,11.5 29.5,10.5 25.5,10.5', YELLOW) + r(29, 9, 1, 1, RED)

export const at = (x: number, y: number, scale: number, art: string) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`

export const SKY = '#70c8f0'
export const OVERCAST = '#b0b8c0'
/** Sea from that height down, between those two edges. */
export const sea = (from: number, to: number, y: number, h: number) => r(from, y, to - from, h, '#1060a0') +
  Array.from({ length: Math.ceil((to - from) / 14) }, (_, i) => r(from + i * 14 + 2, y + 2, 6, 1, '#cfeaff') + r(from + i * 14 + 8, y + 7, 5, 1, '#cfeaff')).join('')
export const cloud = (x: number, y: number) => r(x + 4, y, 12, 3, W) + r(x, y + 3, 24, 4, W)
export const ship = (x: number, y: number) => r(x + 12, y, 1, 18, K) + p(`${x + 14},${y + 2} ${x + 24},${y + 15} ${x + 14},${y + 15}`, W) +
  p(`${x + 11},${y + 4} ${x + 3},${y + 15} ${x + 11},${y + 15}`, W) + p(`${x},${y + 18} ${x + 28},${y + 18} ${x + 23},${y + 25} ${x + 5},${y + 25}`, '#800000')
