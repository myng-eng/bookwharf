import { describe, expect, it } from 'vitest'
import { GRID, icon } from './iconkit'
import { LARGE } from './large'

describe('the icon kit', () => {
  it('lights every solid from the top left', () => {
    const { cells } = icon().slab(2, 2, 10, 8, 'metal')
    expect([cells[2][2], cells[3][3], cells[5][6], cells[8][6], cells[9][6], cells[5][11]]).toEqual(['D', 'W', 'G', 'D', 'K', 'K'])
  })
  it('checks two inks', () => {
    const { cells } = icon().fill(0, 0, 2, 2, 'WY')
    expect(cells.slice(0, 2).map((row) => row.slice(0, 2).join(''))).toEqual(['WY', 'YW'])
  })
  it('refuses to draw off the icon', () => expect(() => icon().fill(30, 0, 3, 1, 'K')).toThrow())
})

/** The rules of design.md, under Icons, that can be counted. */
describe.each(Object.entries(LARGE))('the %s icon', (_, { cells }) => {
  const used = cells.flat().filter(Boolean)
  it('fills its square, and no more', () => {
    const rows = cells.flatMap((row, y) => (row.some(Boolean) ? [y] : []))
    const columns = Array.from({ length: GRID }, (_, x) => x).filter((x) => cells.some((row) => row[x]))
    expect(Math.max(rows.at(-1)! - rows[0], columns.at(-1)! - columns[0]) + 1).toBeGreaterThanOrEqual(24)
  })
  it('has light, shade and a black far edge', () => {
    expect(new Set(used).size).toBeGreaterThanOrEqual(4)
    expect(used.filter((ink) => ink === 'K').length).toBeGreaterThan(20)
  })
})
