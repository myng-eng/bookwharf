// The window manager: which windows are open, where they sit and which is on top.
import { useSyncExternalStore } from 'react'
import { readPref, writePref } from '../core/prefs'

export type App = 'folder' | 'explorer' | 'network' | 'backup' | 'courier' | 'setup' | 'courierSettings' | 'bindery' | 'phrasebook' | 'clipper' | 'find' | 'properties' | 'flight' | 'sink'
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
const SIZES: Record<App, [number, number]> = {
  folder: [430, 300], explorer: [760, 420], network: [366, 420], backup: [366, 330],
  courier: [430, 400], setup: [500, 350], courierSettings: [390, 400], bindery: [900, 560], phrasebook: [360, 420], clipper: [500, 520], find: [460, 340], properties: [366, 400], flight: [430, 220], sink: [360, 186],
}
/** Property sheets keep their own size: they move, but never resize or maximize. */
export const isSheet = (app: App) => !['folder', 'explorer', 'courier', 'bindery', 'phrasebook', 'clipper', 'find'].includes(app)
/** Those that show the help button of a property sheet. */
export const hasHelp = (app: App) => ['network', 'backup', 'courierSettings'].includes(app)

/** Keeps the size sensible and enough of the title bar on screen to drag the window back. */
export function fit(r: Rect, area: Area): Rect {
  const w = Math.min(Math.max(r.w, MIN_SIZE.w), Math.max(area.w, MIN_SIZE.w))
  const h = Math.min(Math.max(r.h, MIN_SIZE.h), Math.max(area.h, MIN_SIZE.h))
  const x = Math.min(Math.max(r.x, 60 - w), area.w - 60)
  const y = Math.min(Math.max(r.y, 0), Math.max(0, area.h - 20))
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

export const keyOf = (app: App, arg: string) => (app === 'folder' || app === 'properties' ? `${app}:${arg}` : app)

/** The same list with that window open, restored and on top. A new one is placed a step down from the last. */
export function opened(list: Win[], app: App, arg: string, area: Area): Win[] {
  const key = keyOf(app, arg)
  const z = Math.max(0, ...list.map((w) => w.z)) + 1
  if (list.some((w) => w.key === key)) return list.map((w) => (w.key === key ? { ...w, z, min: false, arg } : w))
  const [w, h] = SIZES[app]
  const step = (list.length % 8) * 22
  // Several property sheets can be open, so they step aside from each other.
  const x = isSheet(app) ? Math.round((area.w - w) / 2) + (app === 'properties' ? step : 0) : 100 + step
  // Higher up when the screen is short, so the buttons at the bottom stay clear of the taskbar.
  const y = Math.max(0, Math.min(24 + step, area.h - h))
  return [...list, { key, app, arg, z, min: false, max: app === 'bindery', ...fit({ x, y, w, h }, area) }]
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
}
export const area = (): Area => ({ w: innerWidth / scale, h: innerHeight / scale - TASKBAR })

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
export const minimizeAll = () => set(windows.map((w) => ({ ...w, min: true })))
export const cascadeAll = () => set(cascade(windows, area()))
/** Shows another folder in the same window, as Explorer does. */
export const setArg = (key: string, arg: string) => patch(key, { arg })
