// What draws each program: its `load` in programs.ts, or the views.ts of its folder in apps/, found here by
// its place, so a new one needs no line.
import { type ComponentType, lazy } from 'react'
import type { Item } from '../core/files'
import { APPS, type App, PROGRAMS } from './programs'
import type { Win } from './wm'

export type View = ComponentType<{ win: Win; active: boolean; onOpen: (item: Item) => void }>
export interface AppViews {
  views?: Partial<Record<App, View>>
  /** For a program where opening from its icon or the Start menu is more than opening its window. */
  open?: Partial<Record<App, () => void>>
}

const folders = Object.values(import.meta.glob<AppViews>('../apps/*/views.ts', { eager: true, import: 'default' }))
const later = APPS.flatMap((app) => {
  const { load } = PROGRAMS[app]
  return load ? [{ [app]: lazy(() => load().then((view) => ({ default: view }))) }] : []
})
export const VIEWS: Partial<Record<App, View>> = Object.assign({}, ...folders.map((f) => f.views), ...later)
export const OPEN: Partial<Record<App, () => void>> = Object.assign({}, ...folders.map((f) => f.open))
