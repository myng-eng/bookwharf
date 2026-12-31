import { describe, expect, it } from 'vitest'
import { MIN_SIZE, cascade, fit, opened, resize, topOf } from './wm'

const area = { w: 1200, h: 700 }

describe('windows', () => {
  it('opens each file once and brings it forward', () => {
    let list = opened([], 'book', 'a', area)
    list = opened(list, 'books', '', area)
    list = opened(list.map((w) => ({ ...w, min: true })), 'book', 'a', area)
    expect(list).toHaveLength(2)
    expect(topOf(list).key).toBe('book:a')
    expect(list[1].min).toBe(true)
  })
  it('keeps a title bar within reach', () => {
    const r = fit({ x: 5000, y: -40, w: 10, h: 9000 }, area)
    expect(r).toEqual({ x: 1120, y: 0, w: MIN_SIZE.w, h: 700 })
  })
  it('resizes from any side with the opposite one fixed', () => {
    const r = { x: 100, y: 100, w: 500, h: 400 }
    expect(resize(r, 'se', 10, 20)).toEqual({ x: 100, y: 100, w: 510, h: 420 })
    expect(resize(r, 'nw', 1000, 1000)).toEqual({ x: 600 - MIN_SIZE.w, y: 500 - MIN_SIZE.h, w: MIN_SIZE.w, h: MIN_SIZE.h })
    expect(resize(r, 'n', 0, -500)).toEqual({ x: 100, y: 0, w: 500, h: 500 })
  })
  it('cascades in stacking order and restores', () => {
    let list = opened(opened([], 'books', '', area), 'awards', '', area)
    list = cascade(list.map((w) => ({ ...w, max: true, min: true })), area)
    expect(list.map((w) => [w.x, w.min, w.max])).toEqual([[24, false, false], [52, false, false]])
  })
})
