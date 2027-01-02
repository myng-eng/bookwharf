// What Parrot remembers: whether it squawks by itself (on this device), and the last few translations (until the page closes).
import { useSyncExternalStore } from 'react'
import type { Change } from './names'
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

/** Said once on a device: closing the window leaves hover translation on. */
let noting = false
function note(next: boolean) {
  noting = next
  listeners.forEach((f) => f())
}
export const useTrayNote = () => useSyncExternalStore(subscribe, () => noting, () => false)
export const dismissTrayNote = () => note(false)
export function noteClosing() {
  if (!isSquawking() || readPref('trayNoted', false)) return
  writePref('trayNoted', true)
  note(true)
}

/** `into` is the language a machine translated it into. A name from the catalog has none. */
export interface Recent { text: string; into?: 'en' | 'vi' }
let recent: Recent[] = []
export const recentTranslations = () => recent
export function remember(text: string, into?: Recent['into']) {
  const line = text.trim()
  if (line) recent = [{ text: line, into }, ...recent.filter((r) => r.text !== line)].slice(0, 5)
}

type Box = HTMLInputElement | HTMLTextAreaElement
export interface Replacing { box: Box; line: Recent }
/** The replacement being asked about, if one is. */
let asking: Replacing | null = null
function ask(next: Replacing | null) {
  asking = next
  listeners.forEach((f) => f())
}
export const useReplacing = () => useSyncExternalStore(subscribe, () => asking, () => null)
export const keepText = () => ask(null)

/** A recent translation takes the place of all that is in the field, asking first if that would lose something. */
export function offerRecent(box: Box, line: Recent) {
  if (box.value.trim() && box.value !== line.text) ask({ box, line })
  else pasteRecent(box, line)
}

// A field's change is reported while execCommand runs, so a flag up for that long says where the text came from.
let pasting: Change = null
export const pasted = () => pasting
export function pasteRecent(box: Box, { text, into }: Recent) {
  box.focus()
  box.select()
  pasting = into ?? 'catalog'
  try {
    // Typed in, not assigned, so that the form and Undo both see it.
    document.execCommand('insertText', false, text)
  } finally {
    pasting = null
  }
}
