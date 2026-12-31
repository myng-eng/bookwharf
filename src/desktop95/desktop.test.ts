import { describe, expect, it } from 'vitest'
import { cell, dropped, layout, moved, packed } from './desktop'

const room = { w: 800, h: 300 } // Four rows to a column.
const ids = ['a', 'b', 'c', 'd', 'e']

describe('desktop icons', () => {
  it('fills columns from the top left', () => {
    expect(layout(ids, {}, room)).toEqual(packed(ids, room))
    expect(cell(4, room)).toEqual({ x: 82, y: 4 })
  })
  it('lines up icons left between cells, one to a cell', () => {
    const shown = layout(ids, { a: { x: 190, y: 80 }, b: { x: 170, y: 70 } }, room)
    expect(shown.a).toEqual({ x: 162, y: 76 })
    expect(shown.b).not.toEqual(shown.a)
    expect(new Set(Object.values(shown).map((s) => `${s.x},${s.y}`)).size).toBe(ids.length)
  })
  it('drops onto the nearest free cell', () => {
    const shown = layout(ids, {}, room)
    // e sits at 82,4. Back onto a's cell, it takes the next nearest.
    expect(dropped(['e'], { x: -79, y: 1 }, {}, shown, room).e).not.toEqual(shown.a)
    expect(dropped(['e'], { x: 248, y: 146 }, {}, shown, room).e).toEqual({ x: 322, y: 148 })
  })
  it('moves a group in its arrangement, stopping at the edge as one', () => {
    const shown = layout(ids, {}, room)
    const next = dropped(['a', 'b'], { x: 161, y: 70 }, {}, shown, room)
    expect([next.a, next.b]).toEqual([{ x: 162, y: 76 }, { x: 162, y: 148 }])
    const edged = dropped(['a', 'b'], { x: 900, y: 900 }, {}, shown, room)
    expect([edged.a, edged.b]).toEqual([{ x: 642, y: 148 }, { x: 642, y: 220 }])
  })
  it('brings an icon back when the screen has room again', () => {
    const spots = { a: { x: 642, y: 4 } }
    const small = { w: 170, h: 300 }
    const shown = layout(ids, spots, small)
    expect(shown.a!.x).toBeLessThan(small.w)
    const next = dropped(['b'], { x: -80, y: 144 }, spots, shown, small)
    expect(layout(ids, next, room).a).toEqual(spots.a)
  })
  it('reorders when arranged automatically', () => {
    expect(moved(ids, ['e'], { x: 2, y: 76 }, room)).toEqual(['a', 'e', 'b', 'c', 'd'])
    expect(moved(ids, ['a'], { x: 700, y: 200 }, room)).toEqual(['b', 'c', 'd', 'e', 'a'])
    expect(moved(ids, ['d', 'b'], { x: 2, y: 4 }, room)).toEqual(['b', 'd', 'a', 'c', 'e'])
  })
})
