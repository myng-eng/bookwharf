// What draws each program. Each folder of apps/ has a views.ts, found here by its place, so a new one needs no line.
import type { ComponentType } from 'react'
import type { Item } from '../core/files'
import type { App } from './programs'
import type { Win } from './wm'

export type View = ComponentType<{ win: Win; active: boolean; onOpen: (item: Item) => void }>
export interface AppViews {
  views: Partial<Record<App, View>>
  /** For a program where opening from its icon or the Start menu is more than opening its window. */
  open?: Partial<Record<App, () => void>>
}

const folders = Object.values(import.meta.glob<AppViews>('../apps/*/views.ts', { eager: true, import: 'default' }))
export const VIEWS: Partial<Record<App, View>> = Object.assign({}, ...folders.map((f) => f.views))
export const OPEN: Partial<Record<App, () => void>> = Object.assign({}, ...folders.map((f) => f.open))
