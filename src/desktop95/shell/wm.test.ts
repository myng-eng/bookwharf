import { describe, expect, it } from 'vitest'
import { MIN_SIZE, cascade, fit, fitted, opened, resize, scaleFor, strayed, tile, topOf } from './wm'

const area = { w: 1200, h: 700 }

describe('windows', () => {
  it('opens each file once and brings it forward', () => {
    let list = opened([], 'folder', 'books', area)
    list = opened(list, 'explorer', 'c', area)
    list = opened(list.map((w) => ({ ...w, min: true })), 'folder', 'books', area)
    expect(list).toHaveLength(2)
    expect(topOf(list).key).toBe('folder:books')
    expect(list[1].min).toBe(true)
  })
  it('opens a property sheet in the middle, once', () => {
    const list = opened(opened([], 'network', '', area), 'network', '', area)
    expect(list).toHaveLength(1)
    expect([list[0].x, list[0].y]).toEqual([(area.w - list[0].w) / 2, 24])
  })
  it('names the window that took the keyboard when none is left showing', () => {
    const one = opened([], 'folder', 'books', area)
    const two = opened(one, 'find', '', area)
    const down = one.map((w) => ({ ...w, min: true }))
    expect(strayed(one, [])?.key).toBe('folder:books')
    expect(strayed(one, down)?.key).toBe('folder:books')
    // Another window takes the keyboard itself.
    expect(strayed(two, one)).toBeUndefined()
    expect(strayed([], [])).toBeUndefined()
    expect(strayed(down, [])).toBeUndefined()
  })
  it('keeps a title bar within reach', () => {
    const r = fit({ x: 5000, y: -40, w: 10, h: 9000 }, area)
    expect(r).toEqual({ x: 1140, y: 0, w: MIN_SIZE.w, h: 700 })
  })
  it('fits saved windows to a smaller screen and gives them back on a larger one', () => {
    const saved = opened([], 'folder', 'books', area).map((w) => ({ ...w, x: 1000, y: 600 }))
    const small = { w: 800, h: 450 }
    expect(fitted(saved, small)[0]).toMatchObject({ x: 370, y: 150 })
    expect(fitted(saved, area)[0]).toBe(saved[0])
  })
  it('leaves some title bar to hold at the left edge, beside the buttons', () => {
    expect(fit({ x: -5000, y: 10, w: 400, h: 300 }, area).x).toBe(-280)
  })
  it('resizes from any side with the opposite one fixed', () => {
    const r = { x: 100, y: 100, w: 500, h: 400 }
    expect(resize(r, 'se', 10, 20)).toEqual({ x: 100, y: 100, w: 510, h: 420 })
    expect(resize(r, 'nw', 1000, 1000)).toEqual({ x: 600 - MIN_SIZE.w, y: 500 - MIN_SIZE.h, w: MIN_SIZE.w, h: MIN_SIZE.h })
    expect(resize(r, 'n', 0, -500)).toEqual({ x: 100, y: 0, w: 500, h: 500 })
  })
  it('cascades in stacking order and restores', () => {
    let list = opened(opened([], 'folder', 'books', area), 'folder', 'awards', area)
    list = cascade(list.map((w) => ({ ...w, max: true, min: true })), area)
    expect(list.map((w) => [w.x, w.min, w.max])).toEqual([[8, false, false], [30, false, false]])
  })
  it('tiles what shows, one above the other or side by side', () => {
    const three = ['books', 'awards', 'c'].reduce((l, id) => opened(l, 'folder', id, area), opened([], 'network', '', area))
    const list = three.map((w) => (w.arg === 'c' ? { ...w, min: true } : { ...w, max: true }))
    const box = (l: typeof list) => l.map((w) => [w.x, w.y, w.w, w.h])
    const over = tile(list, area, 'horizontal')
    expect(box(over).slice(1, 3)).toEqual([[0, 0, 1200, 350], [0, 350, 1200, 350]])
    expect(box(tile(list, area, 'vertical')).slice(1, 3)).toEqual([[0, 0, 600, 700], [600, 0, 600, 700]])
    // The sheet and the minimized window are left as they were.
    expect([over[0], over[3]]).toEqual([list[0], list[3]])
    expect(over[1].max).toBe(false)
  })
  it('never tiles a window smaller than it may be', () => {
    const room = { w: 800, h: 450 }
    const many = (n: number) => Array.from({ length: n }, (_, i) => String(i)).reduce((l, id) => opened(l, 'folder', id, room), opened([], 'folder', 'x', room))
    for (const how of ['horizontal', 'vertical'] as const) {
      for (const n of [4, 11, 19]) {
        for (const w of tile(many(n), room, how)) {
          expect(w.w).toBeGreaterThanOrEqual(MIN_SIZE.w)
          expect(w.h).toBeGreaterThanOrEqual(MIN_SIZE.h)
          expect(w.x + w.w).toBeLessThanOrEqual(room.w)
          expect(w.y + w.h).toBeLessThanOrEqual(room.h)
        }
      }
    }
    // Five stacked in room for three go into two columns, which fill the screen.
    const five = tile(many(4), room, 'horizontal')
    expect(five.reduce((sum, w) => sum + w.w * w.h, 0)).toBe(room.w * room.h)
  })
  it('enlarges by whole screen pixels and leaves at least 800 by 500', () => {
    expect([scaleFor(1920, 1080, 1), scaleFor(1440, 800, 1), scaleFor(1440, 800, 2), scaleFor(1024, 700, 1)]).toEqual([2, 1, 1.5, 1])
    // Windows set to 125%.
    expect(scaleFor(1536, 864, 1.25)).toBe(1.6)
    // Never more than three screen pixels to one.
    expect(scaleFor(5120, 2880, 1)).toBe(3)
  })
  it('keeps the same size on screen when the browser zooms', () => {
    // A 1920 by 1080 page as the browser reports it at each zoom, in whole CSS pixels.
    for (const zoom of [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]) {
      expect(scaleFor(Math.round(1920 / zoom), Math.round(1080 / zoom), zoom) * zoom).toBeCloseTo(2)
    }
    // Past the point where the desktop would be drawn smaller than 1, it grows with the zoom.
    expect(scaleFor(768, 432, 2.5)).toBe(1)
  })
})
