// What Parrot remembers: whether it squawks by itself (on this device), and the last few translations (until the page closes).
import { useSyncExternalStore } from 'react'
import { readPref, writePref } from './prefs'

const listeners = new Set<() => void>()
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
let squawking: boolean | undefined
export const isSquawking = () => (squawking ??= readPref('squawk', false))
export function setSquawking(on: boolean) {
  squawking = on
  writePref('squawk', on)
  listeners.forEach((f) => f())
}
export const useSquawking = () => useSyncExternalStore(subscribe, isSquawking, () => false)

/** `ml` is false for a name taken from the catalog. */
export interface Recent { text: string; ml: boolean }
let recent: Recent[] = []
export const recentTranslations = () => recent
export function remember(text: string, ml: boolean) {
  const line = text.trim()
  if (line) recent = [{ text: line, ml }, ...recent.filter((r) => r.text !== line)].slice(0, 5)
}

// A field's change is reported while execCommand runs, so a flag up for that long says where the text came from.
let pasting = false
export const pastingML = () => pasting
export function pasteRecent(box: HTMLInputElement | HTMLTextAreaElement, { text, ml }: Recent) {
  box.focus()
  pasting = ml
  try {
    document.execCommand('insertText', false, text)
  } finally {
    pasting = false
  }
}
