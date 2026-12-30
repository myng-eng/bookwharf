import { useState } from 'react'

const PREFIX = 'bookwharf-test:pref:'
export type Theme = 'system' | 'light' | 'dark'

export function readPref<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? '') as T
  } catch {
    return fallback
  }
}
export function writePref(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key)
    else localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // A full browser store only costs the preference, not data.
  }
}
/** State remembered on this device only. */
export function usePref<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readPref(key, fallback))
  return [value, (v: T) => { setValue(v); writePref(key, v) }] as const
}
export function applyTheme() {
  document.documentElement.dataset.theme = readPref<Theme>('theme', 'system')
}
