// The galleon, set down pixel by pixel so that no size of it is ever stretched.

const W = '#ffffff', K = '#000000', SIL = '#c0c0c0', GR = '#808080', R = '#ff0000', MR = '#800000', Y = '#ffff00', O = '#808000'

/** Rows of colours; null is clear. */
export type Sprite = (string | null)[][]
type Point = [number, number]
type Shade = (x: number, y: number) => [string, string?]

function canvas(width: number, height: number) {
  const rows: Sprite = Array.from({ length: height }, () => Array<string | null>(width).fill(null))
  const dot = (x: number, y: number, a: string, b?: string) => {
    if (rows[y]?.[x] !== undefined) rows[y][x] = b && (x + y) % 2 ? b : a
  }
  const line = (x0: number, y0: number, x1: number, y1: number, colour: string) => {
    const [a, b, c, d] = [x0, y0, x1, y1].map(Math.round)
    const steps = Math.max(Math.abs(c - a), Math.abs(d - b), 1)
    for (let i = 0; i <= steps; i++) dot(Math.round(a + ((c - a) * i) / steps), Math.round(b + ((d - b) * i) / steps), colour)
  }
  const inside = (pts: Point[], x: number, y: number) => pts.reduce((within, [a, b], i) => {
    const [c, d] = pts[(i || pts.length) - 1]
    return (b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a ? !within : within
  }, false)
  const shape = (pts: Point[], shade: Shade, edge: string | null = K) => {
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (inside(pts, x + 0.5, y + 0.5)) dot(x, y, ...shade(x, y))
    if (edge) pts.forEach(([x, y], i) => line(x, y, ...pts[(i + 1) % pts.length], edge))
  }
  const stamp = (art: string[], x: number, y: number, colour: string) => art.forEach((row, j) => [...row].forEach((v, i) => v === 'X' && dot(x + i, y + j, colour)))
  return { rows, dot, line, shape, stamp }
}

const SKULL = ['..XXXXX..', '.XXXXXXX.', 'XX..X..XX', 'XX..X..XX', 'XXXX.XXXX', '.XXXXXXX.', '..X.X.X..']
const BONES = ['X.......X', '.XX...XX.', '...XXX...', '.XX...XX.', 'X.......X']
const SMALL_SKULL = ['.XXX.', 'X.X.X', 'XXXXX', '.X.X.']

/** Three masts and a skull, sailing right, for a given width. It is drawn on a 100 by 84 plan. */
export function galleon(width: number): Sprite {
  const k = width / 100, big = width >= 80
  const cv = canvas(width + 1, Math.round(84 * k) + 1)
  const P = (list: Point[]) => list.map(([x, y]): Point => [Math.round(x * k), Math.round(y * k)])
  const masts: Point[] = [[24, 14], [48, 3], [71, 11]]
  for (const [x, top] of masts) for (let d = 0; d < (big ? 2 : 1); d++) cv.line(x * k + d, top * k, x * k + d, 66 * k, d ? MR : K)
  cv.line(84 * k, 58 * k, 99 * k, 40 * k, K)

  /** A square sail, bellied towards the bow. */
  const sail = (cx: number, top: number, half: number, drop: number) => {
    const pts = P([[cx - half, top], [cx + half, top], [cx + half + 3, top + drop * 0.3], [cx + half + 4, top + drop * 0.6], [cx + half + 1, top + drop], [cx + 2, top + drop - 3], [cx - half + 1, top + drop], [cx - half + 3, top + drop * 0.6], [cx - half + 3, top + drop * 0.3]])
    cv.shape(pts, (x) => {
      const across = (x / k - (cx - half)) / (half * 2 + 3)
      return across > 0.75 ? [SIL, GR] : across > 0.55 ? [W, SIL] : [W]
    })
    cv.line((cx - half - 2) * k, top * k, (cx + half + 2) * k, top * k, big ? MR : K)
  }
  cv.shape(P([[74, 16], [97, 42], [76, 46]]), (x) => (x / k > 85 ? [W, SIL] : [W]))
  sail(24, 19, 9, 14)
  sail(23, 36, 11, 18)
  sail(48, 8, 9, 13)
  sail(48, 23, 13, 31)
  const sx = Math.round(49 * k), sy = Math.round((23 + 31 * 0.24) * k)
  if (width >= 60) {
    cv.stamp(SKULL, sx - 4, sy, K)
    cv.stamp(BONES, sx - 4, sy + 8, K)
  } else cv.stamp(SMALL_SKULL, sx - 2, sy + 1, K)
  sail(71, 16, 8, 13)
  sail(71, 32, 11, 21)

  for (const [x, top] of masts) {
    const y = Math.max(0, top - 3)
    cv.shape(P([[x + 1, y], [x + 17, y + 3], [x + 1, y + 7]]), () => [R], MR)
  }

  // The hull: a tall stern on the left, a lifted forecastle on the right.
  cv.shape(P([[3, 48], [22, 50], [23, 61], [65, 62], [67, 56], [89, 55], [84, 68], [74, 80], [66, 83], [22, 83], [11, 76], [5, 63]]), (_, y) => (y / k > 72 ? [MR, K] : [O, MR]))
  for (const [x0, y0, x1, y1, colour] of [[5, 51, 21, 53, Y], [8, 65, 84, 66, Y], [68, 58, 87, 57, Y], [11, 73, 79, 74, big ? O : K]] as const) cv.line(x0 * k, y0 * k, x1 * k, y1 * k, colour)
  // Gun ports, then the stern windows.
  if (width >= 48) for (const x of [22, 32, 42, 52, 62, 72]) for (let i = 0; i < (big ? 4 : 2); i++) for (let j = 0; j < (big ? 4 : 2); j++) cv.dot(Math.round(x * k) + i, Math.round(68 * k) + j, K)
  if (big) for (const x of [7, 13]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) cv.dot(Math.round(x * k) + i, Math.round(55 * k) + j, i === 1 || j === 0 ? Y : W)
  return cv.rows
}

/** One mast, for the 18px rows of the Home chart. */
export function sloop(): Sprite {
  const cv = canvas(23, 16)
  cv.line(11, 0, 11, 11, K)
  cv.shape([[12, 0], [18, 1], [12, 3]], () => [R], null)
  cv.shape([[6, 3], [16, 3], [18, 7], [16, 10], [6, 10], [8, 7]], (x) => (x > 14 ? [SIL, GR] : [W]))
  cv.shape([[0, 9], [5, 10], [5, 11], [22, 10], [18, 15], [4, 15]], () => [O, MR])
  cv.line(2, 11, 19, 11, Y)
  return cv.rows
}
