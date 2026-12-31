import { useSyncExternalStore } from 'react'
import { DATA_KEY, Store } from './sync'

export const store = new Store(localStorage)
export const useStore = () => useSyncExternalStore(store.subscribe, store.getSnapshot)

/** Pulls on open and on return, and saves at once when the page is about to be hidden. */
export function watchPage() {
  const sync = () => void store.sync()
  const onStorage = (e: StorageEvent) => { if (e.key === DATA_KEY) store.adoptStored() }
  document.addEventListener('visibilitychange', sync)
  addEventListener('online', sync)
  addEventListener('storage', onStorage)
  sync()
  return () => {
    document.removeEventListener('visibilitychange', sync)
    removeEventListener('online', sync)
    removeEventListener('storage', onStorage)
  }
}
