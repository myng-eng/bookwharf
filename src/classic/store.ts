import { useSyncExternalStore } from 'react'
import { applyTheme, readPref } from './prefs'
import type { SettingKey } from './settings'
import { DATA_KEY, Store } from './sync'

export const store = new Store(localStorage)
export const useStore = () => useSyncExternalStore(store.subscribe, store.getSnapshot)

/** A synced choice. It re-renders when another device's arrives. */
export function useSetting<T>(key: SettingKey, fallback: T) {
  useStore()
  return [readPref(key, fallback), (v: T) => store.setSetting(key, v)] as const
}

/** Pulls on open and on return, and saves at once when the page is about to be hidden. */
export function watchPage() {
  const sync = () => void store.sync()
  const onStorage = (e: StorageEvent) => { if (e.key === DATA_KEY) store.adoptStored() }
  const unsubscribe = store.subscribe(applyTheme)
  document.addEventListener('visibilitychange', sync)
  addEventListener('online', sync)
  addEventListener('storage', onStorage)
  sync()
  return () => {
    unsubscribe()
    document.removeEventListener('visibilitychange', sync)
    removeEventListener('online', sync)
    removeEventListener('storage', onStorage)
  }
}
