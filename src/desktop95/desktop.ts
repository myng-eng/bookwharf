// Where the desktop's icons sit: one to a cell of a fixed grid, filled in columns from the top left.
export interface Spot { x: number; y: number }
export type Spots = Record<string, Spot>
export interface Room { w: number; h: number }

const LEFT = 2, TOP = 4, WIDE = 80, TALL = 72

const count = (room: Room) => ({
  cols: Math.max(1, Math.floor((room.w - LEFT) / WIDE)),
  rows: Math.max(1, Math.floor((room.h - TOP) / TALL)),
})
const spot = (col: number, row: number): Spot => ({ x: LEFT + col * WIDE, y: TOP + row * TALL })

/** The nth cell down the columns. */
export function cell(n: number, room: Room): Spot {
  const { rows } = count(room)
  return spot(Math.floor(n / rows), n % rows)
}
/** Which of those a point is nearest to. */
export function cellAt(at: Spot, room: Room): number {
  const { cols, rows } = count(room)
  const within = (v: number, max: number) => Math.max(0, Math.min(max - 1, Math.round(v)))
  return within((at.x - LEFT) / WIDE, cols) * rows + within((at.y - TOP) / TALL, rows)
}
/** The cell nearest to a point that nothing else holds. A screen with none left has to double up. */
export function free(at: Spot, taken: Spot[], room: Room): Spot {
  const { cols, rows } = count(room)
  let best: Spot | undefined, least = Infinity
  for (let n = 0; n < cols * rows; n++) {
    const s = cell(n, room)
    const far = (s.x - at.x) ** 2 + (s.y - at.y) ** 2
    if (far < least && !taken.some((t) => t.x === s.x && t.y === s.y)) { best = s; least = far }
  }
  return best ?? cell(cellAt(at, room), room)
}

/** Every icon's cell. Those that have been put somewhere keep it ahead of those that have not. */
export function layout(ids: string[], spots: Spots, room: Room): Spots {
  const shown: Spots = {}
  const put = (id: string, at: Spot) => { shown[id] = free(at, Object.values(shown), room) }
  ids.filter((id) => spots[id]).forEach((id) => put(id, spots[id]!))
  ids.forEach((id, n) => { if (!spots[id]) put(id, cell(n, room)) })
  return shown
}
/** Packed down the columns in this order, as Auto Arrange and Arrange Icons leave them. */
export const packed = (ids: string[], room: Room): Spots => Object.fromEntries(ids.map((id, n) => [id, cell(n, room)]))

/**
 * What to remember after icons are dragged by some distance, the one held first. They keep their arrangement
 * where there is room. An icon the screen had no room for keeps its own place, to return to, unless one of
 * these now has it.
 */
export function dropped(group: string[], by: Spot, spots: Spots, shown: Spots, room: Room): Spots {
  const { cols, rows } = count(room)
  // The group stops at the screen's edge as one, so none of it is squashed against the others.
  const within = (d: number, at: number[], max: number) => Math.max(-Math.min(...at), Math.min(d, Math.max(0, max - Math.max(...at))))
  const last = spot(cols - 1, rows - 1), first = cell(0, room)
  const dx = within(by.x, group.map((id) => shown[id]!.x - first.x), last.x - first.x)
  const dy = within(by.y, group.map((id) => shown[id]!.y - first.y), last.y - first.y)
  const taken = Object.entries(shown).filter(([k]) => !group.includes(k)).map(([, s]) => s)
  const landed: Spots = {}
  for (const id of group) {
    const to = free({ x: shown[id]!.x + dx, y: shown[id]!.y + dy }, taken, room)
    landed[id] = to
    taken.push(to)
  }
  const used = Object.values(landed).map((s) => cellAt(s, room))
  const kept = Object.entries(spots).map(([k, s]): [string, Spot] => [k, used.includes(cellAt(s, room)) && !group.includes(k) ? shown[k]! : s])
  return { ...Object.fromEntries(kept), ...landed }
}
/** The order after icons are let go among packed ones, at the point the held one reached. */
export function moved(ids: string[], group: string[], at: Spot, room: Room): string[] {
  const rest = ids.filter((k) => !group.includes(k))
  rest.splice(Math.min(rest.length, cellAt(at, room)), 0, ...ids.filter((k) => group.includes(k)))
  return rest
}
