import { describe, expect, it } from 'vitest'
import { NONE, choose, banded } from './select'

const order = ['a', 'b', 'c', 'd']
const b = choose(NONE, order, 'b')

describe('choose', () => {
  it('picks one on a plain click', () => {
    expect(choose(b, order, 'c').ids).toEqual(['c'])
  })
  it('adds and takes away with toggle', () => {
    const two = choose(b, order, 'd', { toggle: true })
    expect(two.ids).toEqual(['b', 'd'])
    expect(choose(two, order, 'b', { toggle: true }).ids).toEqual(['d'])
  })
  it('takes the run from the anchor with range, either way', () => {
    const down = choose(b, order, 'd', { range: true })
    expect(down.ids).toEqual(['b', 'c', 'd'])
    expect(choose(down, order, 'a', { range: true }).ids).toEqual(['a', 'b'])
  })
  it('picks one when there is no anchor to run from', () => {
    expect(choose(NONE, order, 'c', { range: true }).ids).toEqual(['c'])
  })
})

describe('a box dragged over files', () => {
  it('flips what it touches and keeps the rest', () => {
    expect(banded([], ['a', 'b'])).toEqual(['a', 'b'])
    expect(banded(['a', 'c'], ['a', 'b'])).toEqual(['c', 'b'])
  })
})
