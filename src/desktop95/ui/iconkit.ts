// The kit every 32px icon is drawn with. It settles light, edges and materials, so that an icon only says
// what its shapes are. The rules are in design.md, under Icons.

/** The 16 VGA colours. Two letters together are a checked mix of both. */
export const INKS = {
  K: '#000000', W: '#ffffff', G: '#c0c0c0', D: '#808080', R: '#ff0000', M: '#800000', Y: '#ffff00', O: '#808000',
  B: '#0000ff', N: '#000080', C: '#00ffff', T: '#008080', L: '#00ff00', E: '#008000', F: '#ff00ff', P: '#800080',
} as const
type Letter = keyof typeof INKS
export type Ink = Letter | `${Letter}${Letter}`

/** What a thing is made of: its edge towards the light, its lit side, its body and its shaded side. */
interface Material { edge: Ink; lit: Ink; body: Ink; shade: Ink }
export const MATERIALS = {
  metal: { edge: 'D', lit: 'W', body: 'G', shade: 'D' },
  paper: { edge: 'D', lit: 'W', body: 'W', shade: 'G' },
  parchment: { edge: 'O', lit: 'W', body: 'WY', shade: 'O' },
  card: { edge: 'O', lit: 'W', body: 'YW', shade: 'O' },
  brass: { edge: 'O', lit: 'W', body: 'Y', shade: 'O' },
  wood: { edge: 'M', lit: 'O', body: 'MO', shade: 'M' },
  red: { edge: 'M', lit: 'RW', body: 'R', shade: 'M' },
  leather: { edge: 'M', lit: 'R', body: 'M', shade: 'MK' },
  purple: { edge: 'P', lit: 'F', body: 'P', shade: 'PK' },
  navy: { edge: 'N', lit: 'B', body: 'N', shade: 'NK' },
  sea: { edge: 'N', lit: 'C', body: 'B', shade: 'N' },
  leaf: { edge: 'E', lit: 'L', body: 'E', shade: 'EK' },
  glass: { edge: 'D', lit: 'W', body: 'C', shade: 'CT' },
} satisfies Record<string, Material>
export type Stuff = keyof typeof MATERIALS

type Inside = (x: number, y: number) => boolean
type Point = readonly [x: number, y: number]
export const GRID = 32

export class Icon32 {
  readonly cells: (Letter | null)[][] = Array.from({ length: GRID }, () => Array(GRID).fill(null))

  dot(x: number, y: number, ink: Ink) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) throw new Error(`${x},${y} is off the icon`)
    this.cells[y][x] = ink[(x + y) % ink.length] as Letter
    return this
  }
  /** Flat colour, for marks on a thing: lines of writing, a slot, a lamp. */
  fill(x: number, y: number, w: number, h: number, ink: Ink) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, ink)
    return this
  }
  /** Any solid thing. Light falls from the top left: that edge is soft and the far one black, with a lit and a shaded side within. */
  solid(inside: Inside, stuff: Stuff) {
    const { edge, lit, body, shade } = MATERIALS[stuff]
    const far: Inside = (x, y) => inside(x, y) && (!inside(x + 1, y) || !inside(x, y + 1))
    const near: Inside = (x, y) => inside(x, y) && !far(x, y) && (!inside(x - 1, y) || !inside(x, y - 1))
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      if (!inside(x, y)) continue
      this.dot(x, y, far(x, y) ? 'K' : near(x, y) ? edge : far(x + 1, y) || far(x, y + 1) ? shade : near(x - 1, y) || near(x, y - 1) ? lit : body)
    }
    return this
  }
  slab(x: number, y: number, w: number, h: number, stuff: Stuff) {
    return this.solid((i, j) => i >= x && j >= y && i < x + w && j < y + h, stuff)
  }
  disc(cx: number, cy: number, radius: number, stuff: Stuff) {
    return this.solid((x, y) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= radius ** 2, stuff)
  }
  /** Corners lie between pixels, as on squared paper. */
  shape(points: Point[], stuff: Stuff) {
    return this.solid((x, y) => {
      let odd = false
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length]
        if (ay > y + 0.5 !== by > y + 0.5 && x + 0.5 < ((bx - ax) * (y + 0.5 - ay)) / (by - ay) + ax) odd = !odd
      })
      return odd
    }, stuff)
  }
  /** Something sunk into a surface, such as a screen: dark towards the light and lit on the far side. */
  sunk(x: number, y: number, w: number, h: number, ink: Ink) {
    return this.fill(x, y, w, h, 'W').fill(x, y, w - 1, h - 1, 'K').fill(x + 1, y + 1, w - 2, h - 2, ink)
  }
  /** Small detail, pixel by pixel: a letter an ink, a dot nothing. */
  stamp(x: number, y: number, rows: string[]) {
    rows.forEach((row, j) => [...row].forEach((ink, i) => { if (ink !== '.') this.dot(x + i, y + j, ink as Letter) }))
    return this
  }

  // Things that several icons share, so that a page or a lens is the same one everywhere.
  page(x: number, y: number, w: number, h: number) {
    const f = 6
    return this.shape([[x, y], [x + w - f, y], [x + w, y + f], [x + w, y + h], [x, y + h]], 'paper')
      .shape([[x + w - f, y], [x + w, y + f], [x + w - f, y + f]], 'metal').fill(x + w - f, y + f - 1, f, 1, 'D')
  }
  book(x: number, y: number, w: number, h: number, stuff: Stuff) {
    return this.slab(x, y, w, h, stuff).fill(x + 3, y + 1, 1, h - 3, 'K').fill(x + 2, y + h - 3, w - 3, 2, 'WG').fill(x + 1, y + h - 1, w - 1, 1, 'K')
  }
  folder() {
    return this.shape([[1, 7], [3, 5], [12, 5], [15, 8], [30, 8], [30, 28], [1, 28]], 'card').slab(1, 11, 29, 18, 'card')
  }
  monitor(x: number, y: number, w: number, h: number, screen: Ink) {
    return this.slab(x, y, w, h, 'metal').sunk(x + 3, y + 3, w - 6, h - 6, screen)
  }
  lens(cx: number, cy: number, radius: number) {
    const c = Math.round(radius * 0.7)
    return this.shape([[cx + c - 1, cy + c + 1], [cx + c + 1, cy + c - 1], [cx + c + 9, cy + c + 7], [cx + c + 7, cy + c + 9]], 'wood')
      .disc(cx, cy, radius, 'metal').disc(cx, cy, radius - 2, 'glass').fill(cx - 3, cy - 3, 3, 1, 'W').fill(cx - 3, cy - 2, 1, 2, 'W')
  }

  /** SVG markup: one rectangle for each run of a colour. */
  get art() {
    return this.cells.map((row, y) => {
      let out = ''
      for (let x = 0, end; x < GRID; x = end) {
        for (end = x + 1; end < GRID && row[end] === row[x];) end++
        if (row[x]) out += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${INKS[row[x]!]}"/>`
      }
      return out
    }).join('')
  }
}
export const icon = () => new Icon32()
