// The window manager: which windows are open, where they sit and which is on top.
import { useSyncExternalStore } from 'react'
import { readPref, writePref } from './prefs'

export type App = 'books' | 'awards' | 'book' | 'award' | 'bulk' | 'settings' | 'wizard'
export interface Rect { x: number; y: number; w: number; h: number }
export interface Win extends Rect {
  /** One window per program and file, so opening it again brings it forward. */
  key: string
  app: App
  /** A record id, "new", a settings tab, or what the bookmarklet read. */
  arg: string
  z: number
  min: boolean
  max: boolean
}
export interface Area { w: number; h: number }

export const TASKBAR = 40
export const MIN_SIZE = { w: 320, h: 220 }
const SIZES: Record<App, [number, number]> = {
  books: [760, 500], awards: [640, 420], book: [560, 600], award: [540, 580], bulk: [560, 620], settings: [520, 500], wizard: [660, 540],
}

/** Keeps the size sensible and enough of the title bar on screen to drag the window back. */
export function fit(r: Rect, area: Area): Rect {
  const w = Math.min(Math.max(r.w, MIN_SIZE.w), Math.max(area.w, MIN_SIZE.w))
  const h = Math.min(Math.max(r.h, MIN_SIZE.h), Math.max(area.h, MIN_SIZE.h))
  const x = Math.min(Math.max(r.x, 80 - w), area.w - 80)
  const y = Math.min(Math.max(r.y, 0), Math.max(0, area.h - 30))
  return { x, y, w, h }
}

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

export const keyOf = (app: App, arg: string) => (app === 'book' || app === 'award' ? `${app}:${arg}` : app)

/** The same list with that window open, restored and on top. A new one is placed a step down from the last. */
export function opened(list: Win[], app: App, arg: string, area: Area): Win[] {
  const key = keyOf(app, arg)
  const z = Math.max(0, ...list.map((w) => w.z)) + 1
  if (list.some((w) => w.key === key)) {
    return list.map((w) => (w.key === key ? { ...w, z, min: false, arg: arg || w.arg } : w))
  }
  const [w, h] = SIZES[app]
  const step = (list.length % 8) * 28
  return [...list, { key, app, arg, z, min: false, max: false, ...fit({ x: 112 + step, y: 16 + step, w, h }, area) }]
}

/** The window keyboard input goes to. */
export const topOf = (list: Win[]) => list.filter((w) => !w.min).sort((a, b) => b.z - a.z)[0]

export function cascade(list: Win[], area: Area): Win[] {
  const order = [...list].sort((a, b) => a.z - b.z)
  return list.map((w) => {
    const step = order.indexOf(w) * 28
    return { ...w, max: false, min: false, ...fit({ x: 24 + step, y: 16 + step, w: w.w, h: w.h }, area) }
  })
}

export const area = (): Area => ({ w: Math.max(innerWidth, 1024), h: innerHeight - TASKBAR })

const restore = (): Win[] => {
  const saved = typeof localStorage === 'undefined' ? null : readPref<Win[] | null>('windows', null)
  if (!Array.isArray(saved)) return []
  return saved.filter((w) => w && w.app in SIZES && typeof w.key === 'string' && [w.x, w.y, w.w, w.h, w.z].every(Number.isFinite))
}
let windows = restore()
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const set = (next: Win[]) => {
  windows = next
  writePref('windows', windows)
  listeners.forEach((fn) => fn())
}
const patch = (key: string, part: Partial<Win>) => set(windows.map((w) => (w.key === key ? { ...w, ...part } : w)))

export const useWindows = () => useSyncExternalStore(subscribe, () => windows)
export const openWindow = (app: App, arg = '') => set(opened(windows, app, arg, area()))
export const closeWindow = (key: string) => set(windows.filter((w) => w.key !== key))
export const focusWindow = (key: string) => {
  if (topOf(windows)?.key === key) return
  patch(key, { z: Math.max(0, ...windows.map((w) => w.z)) + 1, min: false })
}
export const minimize = (key: string) => patch(key, { min: true })
export const toggleMax = (key: string) => patch(key, { max: !windows.find((w) => w.key === key)?.max })
export const place = (key: string, rect: Rect) => patch(key, fit(rect, area()))
export const setArg = (key: string, arg: string) => patch(key, { arg })
export const minimizeAll = () => set(windows.map((w) => ({ ...w, min: true })))
export const cascadeAll = () => set(cascade(windows, area()))

/** Opens what an in-app address names, as in "#/books/ID" or "#/settings/data". */
export function openPath(hash: string) {
  const [page, id = '', action] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'import') return openWindow('wizard', id)
  if (page === 'settings') return openWindow('settings', id)
  if (page !== 'books' && page !== 'awards') return
  if (id === 'bulk') return openWindow('bulk')
  if (!id) return openWindow(page)
  const one = page === 'books' ? 'book' : 'award'
  if (action === 'edit') editing.add(keyOf(one, id))
  openWindow(one, id)
}
/** Files asked to open ready for editing. */
export const editing = new Set<string>()
