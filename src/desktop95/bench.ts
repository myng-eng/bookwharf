// What is on The Bindery's bench: the open books, edits not yet saved, and packages waiting. Kept in the browser.
import { useSyncExternalStore } from 'react'
import { type Book, newBook, tidyNames } from './model'
import { type Row, rowsOf, withRows } from './names'
import { type Fresh, type Package, type Unpackable, isEmpty, unpack } from './packages'
import type { SourceId } from './courier'
import { readPref, writePref } from './prefs'
import { store } from './store'

export interface Draft {
  book: Book
  titles: Row[]
  authors: Row[]
  /** When the saved book was last changed, as it was when editing began. Empty for a new book. */
  base: string
  fresh?: Fresh
  offers?: Unpackable['offers']
  /** Packages unpacked into this draft. They go back to waiting if it is dropped unsaved. */
  packages?: Package[]
}
export type View = 'home' | 'bench' | 'packages'
export interface Bench { open: string[]; active: string; drafts: Record<string, Draft>; packages: Package[]; view: View }

const EMPTY: Bench = { open: [], active: '', drafts: {}, packages: [], view: 'home' }
const stored = (): Bench => ({ ...EMPTY, ...readPref<Partial<Bench>>('bench', {}) })
let bench: Bench = typeof localStorage === 'undefined' ? EMPTY : stored()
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
// The bookmark opens a new tab, so another tab's packages must not be written over.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== 'bookwharf95:pref:bench') return
    bench = { ...stored(), view: bench.view, active: bench.active }
    listeners.forEach((fn) => fn())
  })
}
export const useBench = () => useSyncExternalStore(subscribe, () => bench)
export const getBench = () => bench

export const draftOf = (book: Book, base = book.updatedAt): Draft => ({ book, titles: rowsOf(book, 'title'), authors: rowsOf(book, 'author'), base })
/** The record a draft would save. */
export const recordOf = (d: Draft): Book => tidyNames(withRows(withRows(d.book, 'title', d.titles), 'author', d.authors))

export const show = (view: View) => set({ ...bench, view })
export function openOnBench(id: string) {
  set({ ...bench, view: 'bench', open: bench.open.includes(id) ? bench.open : [...bench.open, id], active: id })
}
const blankDraft = (): Draft => {
  const blank = { text: '', kind: 'original' as const, shown: true }
  return { book: newBook(), titles: [blank], authors: [blank], base: '' }
}
export function newOnBench() {
  const draft = blankDraft(), { id } = draft.book
  set({ ...bench, view: 'bench', open: [...bench.open, id], active: id, drafts: { ...bench.drafts, [id]: draft } })
}
export function deliver(source: SourceId, book: Book) {
  set({ ...bench, view: 'packages', packages: [...bench.packages, { id: book.id, source, book }] })
}
export const repack = (pack: Package) => set({ ...bench, packages: bench.packages.map((p) => (p.id === pack.id ? pack : p)) })
export const discard = (id: string) => set({ ...bench, packages: bench.packages.filter((p) => p.id !== id) })
/** Lays a waiting package onto that book, or onto a new one. False if it held nothing the book lacks. */
export function unpackTo(packId: string, target: Book | undefined) {
  const pack = bench.packages.find((p) => p.id === packId)
  if (!pack) return true
  const was = target ? (bench.drafts[target.id] ?? draftOf(target)) : blankDraft()
  const id = was.book.id
  const next = unpack(was, pack.book)
  const nothing = isEmpty(unpack({ ...was, fresh: undefined, offers: undefined }, pack.book))
  set({
    ...bench, view: 'bench', active: id, open: bench.open.includes(id) ? bench.open : [...bench.open, id],
    packages: bench.packages.filter((p) => p.id !== packId),
    drafts: nothing ? bench.drafts : { ...bench.drafts, [id]: { ...next, packages: [...(was.packages ?? []), pack] } },
  })
  return !nothing
}
export const activate = (id: string) => set({ ...bench, view: 'bench', active: id })
export const change = (draft: Draft) => set({ ...bench, drafts: { ...bench.drafts, [draft.book.id]: draft } })
const dropDraft = (id: string) => Object.fromEntries(Object.entries(bench.drafts).filter(([k]) => k !== id))
const returned = (id: string) => [...bench.packages, ...(bench.drafts[id]?.packages ?? [])]
export const revert = (id: string) => set({ ...bench, drafts: dropDraft(id), packages: returned(id) })
export function closeBook(id: string) {
  const open = bench.open.filter((k) => k !== id)
  const at = bench.open.indexOf(id)
  set({ ...bench, open, active: bench.active === id ? (open[Math.min(at, open.length - 1)] ?? '') : bench.active, drafts: dropDraft(id), packages: returned(id) })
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
