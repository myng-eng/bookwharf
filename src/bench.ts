// What is on The Bindery's bench: the open books, and edits not yet saved. Kept in the browser.
import { useSyncExternalStore } from 'react'
import { type Book, newBook, tidyNames } from './model'
import { type Row, rowsOf, withRows } from './names'
import { readPref, writePref } from './prefs'
import { store } from './store'

export interface Draft {
  book: Book
  titles: Row[]
  authors: Row[]
  /** When the saved book was last changed, as it was when editing began. Empty for a new book. */
  base: string
}
export interface Bench { open: string[]; active: string; drafts: Record<string, Draft> }

const EMPTY: Bench = { open: [], active: '', drafts: {} }
let bench: Bench = typeof localStorage === 'undefined' ? EMPTY : readPref('bench', EMPTY)
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const set = (next: Bench) => {
  bench = next
  writePref('bench', bench)
  listeners.forEach((fn) => fn())
}
export const useBench = () => useSyncExternalStore(subscribe, () => bench)
export const getBench = () => bench

export const draftOf = (book: Book, base = book.updatedAt): Draft => ({ book, titles: rowsOf(book, 'title'), authors: rowsOf(book, 'author'), base })
/** The record a draft would save. */
export const recordOf = (d: Draft): Book => tidyNames(withRows(withRows(d.book, 'title', d.titles), 'author', d.authors))

export function openOnBench(id: string) {
  set({ ...bench, open: bench.open.includes(id) ? bench.open : [...bench.open, id], active: id })
}
export function newOnBench() {
  const book = newBook()
  const blank = { text: '', kind: 'original' as const, shown: true }
  set({ open: [...bench.open, book.id], active: book.id, drafts: { ...bench.drafts, [book.id]: { book, titles: [blank], authors: [blank], base: '' } } })
}
export const activate = (id: string) => set({ ...bench, active: id })
export const change = (draft: Draft) => set({ ...bench, drafts: { ...bench.drafts, [draft.book.id]: draft } })
const dropDraft = (id: string) => Object.fromEntries(Object.entries(bench.drafts).filter(([k]) => k !== id))
export const revert = (id: string) => set({ ...bench, drafts: dropDraft(id) })
export function closeBook(id: string) {
  const open = bench.open.filter((k) => k !== id)
  const at = bench.open.indexOf(id)
  set({ open, active: bench.active === id ? (open[Math.min(at, open.length - 1)] ?? '') : bench.active, drafts: dropDraft(id) })
}
/** Saves the draft. False if it has no title yet. */
export function save(id: string) {
  const draft = bench.drafts[id]
  if (!draft) return true
  const record = recordOf(draft)
  if (!record.title) return false
  store.put('books', record)
  set({ ...bench, drafts: dropDraft(id) })
  return true
}
