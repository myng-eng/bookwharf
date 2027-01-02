// The window manager: which windows are open, where they sit and which is on top.
import { useSyncExternalStore } from 'react'
import { readPref, writePref } from '../core/prefs'
import { type App, PROGRAMS } from './programs'

export type { App }
export interface Rect { x: number; y: number; w: number; h: number }
export interface Win extends Rect {
  /** One window per folder, and one Explorer, so opening again brings it forward. */
  key: string
  app: App
  /** The folder shown. */
  arg: string
  z: number
  min: boolean
  max: boolean
}
export interface Area { w: number; h: number }

export const TASKBAR = 28
export const MIN_SIZE = { w: 200, h: 130 }
/** Property sheets keep their own size: they move, but never resize or maximize. */
export const isSheet = (app: App) => !!PROGRAMS[app].sheet
/** Those that show the help button of a property sheet. */
export const hasHelp = (app: App) => !!PROGRAMS[app].help

/** Keeps the size sensible and enough of the title bar on screen to drag the window back. */
export function fit(r: Rect, area: Area): Rect {
  const w = Math.min(Math.max(r.w, MIN_SIZE.w), Math.max(area.w, MIN_SIZE.w))
  const h = Math.min(Math.max(r.h, MIN_SIZE.h), Math.max(area.h, MIN_SIZE.h))
  // Off the left edge the caption buttons show first, so more is kept there to leave some bar to hold.
  const x = Math.min(Math.max(r.x, 120 - w), area.w - 60)
  const y = Math.min(Math.max(r.y, 0), Math.max(0, area.h - 20))
  return { x, y, w, h }
}

/**
 * The windows as drawn: one with too little left on screen to hold is brought wholly back. What was saved is
 * kept, so a screen made larger again gives it back.
 */
export const fitted = (list: Win[], area: Area): Win[] => list.map((w) => {
  const r = fit(w, area)
  if (r.x === w.x && r.y === w.y && r.w === w.w && r.h === w.h) return w
  const within = (at: number, size: number, room: number) => Math.max(0, Math.min(at, room - size))
  return { ...w, ...r, x: r.x === w.x ? r.x : within(r.x, r.w, area.w), y: r.y === w.y ? r.y : within(r.y, r.h, area.h) }
})

/** `edge` names the sides being dragged: "n", "se" and so on. The opposite sides stay put. */
export function resize(r: Rect, edge: string, dx: number, dy: number): Rect {
  let { x, y, w, h } = r
  if (edge.includes('e')) w = Math.max(MIN_SIZE.w, r.w + dx)
  if (edge.includes('s')) h = Math.max(MIN_SIZE.h, r.h + dy)
  if (edge.includes('w')) {
    w = Math.max(MIN_SIZE.w, r.w - dx)
    x = r.x + r.w - w
  }
  if (edge.includes('n')) {
    h = Math.max(MIN_SIZE.h, r.h - Math.max(dy, -r.y))
    y = r.y + r.h - h
  }
  return { x, y, w, h }
}

export const keyOf = (app: App, arg: string) => (PROGRAMS[app].each ? `${app}:${arg}` : app)

/** The same list with that window open, restored and on top. A new one is placed a step down from the last. */
export function opened(list: Win[], app: App, arg: string, area: Area): Win[] {
  const key = keyOf(app, arg)
  const z = Math.max(0, ...list.map((w) => w.z)) + 1
  if (list.some((w) => w.key === key)) return list.map((w) => (w.key === key ? { ...w, z, min: false, arg } : w))
  const { size: [w, h], sheet, each, max = false } = PROGRAMS[app]
  const step = (list.length % 8) * 22
  // Several property sheets can be open, so they step aside from each other.
  const x = sheet ? Math.round((area.w - w) / 2) + (each ? step : 0) : 100 + step
  // Higher up when the screen is short, so the buttons at the bottom stay clear of the taskbar.
  const y = Math.max(0, Math.min(24 + step, area.h - h))
  return [...list, { key, app, arg, z, min: false, max, ...fit({ x, y, w, h }, area) }]
}

/** The window keyboard input goes to. */
export const topOf = (list: Win[]) => list.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0]

/** The window that was closed or minimized and left none showing, so nothing else will take the keyboard. */
export const strayed = (before: Win[], after: Win[]): Win | undefined => (topOf(after) ? undefined : topOf(before))

export function cascade(list: Win[], area: Area): Win[] {
  const order = [...list].sort((a, b) => a.z - b.z)
  return list.map((w) => {
    const step = order.indexOf(w) * 22
    return { ...w, max: false, min: false, ...fit({ x: 8 + step, y: 8 + step, w: w.w, h: w.h }, area) }
  })
}

/** "horizontal" lays windows one above the other, "vertical" side by side, as 1995 named them. */
export type Tiling = 'horizontal' | 'vertical'
export const canTile = (w: Win) => !w.min && !isSheet(w.app)

/**
 * Shares the screen among the windows that show, leaving minimized ones and property sheets alone. When
 * they would get smaller than a window may be, they go into more columns (or rows); past what the screen
 * holds at that size, they overlap.
 */
export function tile(list: Win[], area: Area, how: Tiling): Win[] {
  const tiled = list.filter(canTile)
  const stacked = how === 'horizontal'
  // "Along" is the way the windows follow each other, "across" the other way.
  const along = stacked ? area.h : area.w, across = stacked ? area.w : area.h
  const leastAlong = stacked ? MIN_SIZE.h : MIN_SIZE.w, leastAcross = stacked ? MIN_SIZE.w : MIN_SIZE.h
  const most = Math.max(1, Math.floor(along / leastAlong))
  const strips = Math.ceil(tiled.length / most)
  const rects = new Map<string, Rect>()
  let next = 0
  for (let s = 0; s < strips; s++) {
    // Later strips take the ones left over.
    const count = Math.floor((tiled.length + s) / strips)
    const from = Math.round((s * across) / strips), to = Math.round(((s + 1) * across) / strips)
    for (let i = 0; i < count; i++) {
      const start = Math.round((i * along) / count), end = Math.round(((i + 1) * along) / count)
      const size = Math.max(to - from, leastAcross), length = Math.max(end - start, leastAlong)
      const at = Math.max(0, Math.min(from, across - size))
      rects.set(tiled[next++].key, stacked ? { x: at, y: start, w: size, h: length } : { x: start, y: at, w: length, h: size })
    }
  }
  return list.map((w) => (rects.has(w.key) ? { ...w, max: false, ...rects.get(w.key)! } : w))
}

/** How much the whole screen is enlarged. Pointer positions and the viewport are divided by it. */
export let scale = 1
/** No screen is drawn with more than this many of its pixels to one of the desktop's. */
const MOST = 3
/**
 * A whole number of screen pixels to one of the desktop's, as many as leave 800 by 500. It counts the
 * window's screen pixels, which browser zoom does not change, so zooming keeps the size. The scale never
 * goes under 1, so a large enough zoom still enlarges.
 */
export function scaleFor(width: number, height: number, ratio: number) {
  // The browser reports the viewport in whole CSS pixels, so a fit can come out a fraction short.
  const pixels = Math.floor(Math.min((width * ratio) / 800, (height * ratio) / 500) + 0.01)
  return Math.max(1, Math.min(pixels, MOST) / ratio)
}
export function rescale() {
  scale = scaleFor(innerWidth, innerHeight, devicePixelRatio)
  document.documentElement.style.zoom = String(scale)
  // The room is measured in the new scale.
  publish()
}
export const area = (): Area => ({ w: innerWidth / scale, h: innerHeight / scale - TASKBAR })

const restore = (): Win[] => {
  const saved = typeof localStorage === 'undefined' ? null : readPref<Win[] | null>('windows', null)
  if (!Array.isArray(saved)) return []
  return saved.filter((w) => w && w.app in PROGRAMS && typeof w.key === 'string' && [w.x, w.y, w.w, w.h, w.z].every(Number.isFinite))
}
let windows = restore()
let shown = windows
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const publish = () => {
  shown = typeof innerWidth === 'undefined' ? windows : fitted(windows, area())
  listeners.forEach((fn) => fn())
}
const set = (next: Win[]) => {
  windows = next
  writePref('windows', windows)
  publish()
}
const patch = (key: string, part: Partial<Win>) => set(windows.map((w) => (w.key === key ? { ...w, ...part } : w)))

export const useWindows = () => useSyncExternalStore(subscribe, () => shown)
export const openWindow = (app: App, arg = '') => set(opened(windows, app, arg, area()))
export const closeWindow = (key: string) => set(windows.filter((w) => w.key !== key))
export const focusWindow = (key: string) => {
  if (topOf(windows)?.key === key) return
  patch(key, { z: Math.max(0, ...windows.map((w) => w.z)) + 1, min: false })
}
export const minimize = (key: string) => patch(key, { min: true })
export const toggleMax = (key: string) => patch(key, { max: !windows.find((w) => w.key === key)?.max })
export const place = (key: string, rect: Rect) => patch(key, fit(rect, area()))
export const minimizeAll = () => set(windows.map((w) => ({ ...w, min: true })))
export const cascadeAll = () => set(cascade(windows, area()))
export const tileAll = (how: Tiling) => set(tile(windows, area(), how))
/** Shows another folder in the same window, as Explorer does. */
export const setArg = (key: string, arg: string) => patch(key, { arg })
