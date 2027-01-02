// The newer pictures are drawn as vectors and then shown as 1995 bitmaps: one art pixel to one screen
// pixel, in the 16 VGA colours.

const K = '000000', W = 'ffffff', G = 'c0c0c0', D = '808080', R = 'ff0000', MR = '800000', Y = 'ffff00', O = '808000', N = '000080', B = '0000ff', T = '008080', C = '00ffff', Gn = '008000', P = '800080'
export const VGA = [K, W, G, D, R, MR, Y, O, N, B, T, C, Gn, P, '00ff00', 'ff00ff']

/** A colour, or a checked mix of two with the second's share in quarters. */
type Ink = [string] | [string, string, 1 | 2]
/** What each colour in the drawings turns into, for icons and other small things. */
export const SOLID: Record<string, Ink> = {
  '000': [K], 'fff': [W], '000080': [N], '0000ff': [B], '008000': [Gn], '008080': [T], '800000': [MR], '800080': [P], '808000': [O], '808080': [D], 'c0c0c0': [G], 'ff0000': [R], 'ff0': [Y],
  '0080ff': [B], '0a3c68': [N], '1060a0': [N], '108040': [Gn], '704818': [MR], '70c8f0': [T], '805020': [MR], 'a06a30': [MR], 'a07010': [O], 'a89050': [O], 'a8b0b8': [G], 'aee': [C],
  'b0b8c0': [G], 'c89050': [O], 'c8a060': [O], 'cfeaff': [C], 'd8c080': [O], 'e02020': [R], 'e0e0e0': [G], 'e8b820': [Y], 'e8d8a8': [W], 'f08020': [O], 'f0a020': [Y], 'f0e070': [Y],
  'f0e0b0': [W], 'ffc400': [Y], 'ffdd00': [Y],
}
/** For the wide pictures: sky, sea, deep water, wood and parchment are checked. */
export const SHADED: Record<string, Ink> = {
  ...SOLID, '70c8f0': [C, W, 2], '1060a0': [N, B, 2], '0a3c68': [N, K, 1], 'a06a30': [O, MR, 2], 'b0b8c0': [G, D, 1], 'd8c080': [Y, O, 2], 'f0e0b0': [W, Y, 1],
}

export const rgb = (hex: string) => (hex.length === 3 ? [...hex].map((c) => parseInt(c + c, 16)) : [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)))
const ORDER = [0, 2, 3, 1]

/** Repaints a bitmap in place: every pixel wholly clear, or one of the 16 colours. */
export function quantize(data: Uint8ClampedArray, width: number, inks: Record<string, Ink>) {
  const table = Object.entries(inks).map(([from, [a, b = a, share = 0]]) => ({ from: rgb(from), a: rgb(a), b: rgb(b), share }))
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) {
      data[i + 3] = 0
      continue
    }
    let best = table[0], distance = Infinity
    for (const ink of table) {
      const d = (ink.from[0] - data[i]) ** 2 + (ink.from[1] - data[i + 1]) ** 2 + (ink.from[2] - data[i + 2]) ** 2
      if (d < distance) [distance, best] = [d, ink]
    }
    const x = (i / 4) % width, y = Math.floor(i / 4 / width)
    data.set([...(ORDER[(y % 2) * 2 + (x % 2)] < best.share ? best.b : best.a), 255], i)
  }
}
