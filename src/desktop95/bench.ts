// What is on the Chart Room's bench: the open books, edits not yet saved, and packages waiting. Kept in the browser.
import { useSyncExternalStore } from 'react'
import { type Shipment, type Unpacked, plan, reverse } from './clipper'
import { type Book, type Via, newBook, tidyNames, withIntel } from './model'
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
export interface Bench {
  open: string[]
  active: string
  drafts: Record<string, Draft>
  packages: Package[]
  /** Lists from Dragnet, each one package of many books. */
  shipments: Shipment[]
  /** The last list unpacked, which can be taken back. */
  unpacked?: Unpacked
  view: View
}

const EMPTY: Bench = { open: [], active: '', drafts: {}, packages: [], shipments: [], view: 'home' }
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
/** As many as the Documents menu has room for. */
const RECENT = 12
export const recentBooks = () => readPref<string[]>('recent', [])
const remember = (...ids: string[]) => writePref('recent', [...[...ids].reverse(), ...recentBooks().filter((k) => !ids.includes(k))].slice(0, RECENT))
/** More than anyone will open by hand, so that a runaway selection still stops somewhere. */
export const DECK_LIMIT = 999
/** Opens as many of these as there is room for, and returns how many were left out. `front` is left showing. */
export function openAll(ids: string[], front: string) {
  const fresh = ids.filter((id) => !bench.open.includes(id))
  const added = fresh.slice(0, Math.max(0, DECK_LIMIT - bench.open.length))
  const open = [...bench.open, ...added]
  const active = open.includes(front) ? front : (added[added.length - 1] ?? ids.find((id) => open.includes(id)) ?? bench.active)
  const opened = ids.filter((id) => open.includes(id))
  if (opened.length) remember(...opened)
  set({ ...bench, view: 'bench', open, active })
  return fresh.length - added.length
}
export const openOnBench = (id: string) => openAll([id], id) === 0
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
const without = (ids: string[]) => Object.fromEntries(Object.entries(bench.drafts).filter(([k]) => !ids.includes(k)))
const returned = (ids: string[]) => [...bench.packages, ...ids.flatMap((id) => bench.drafts[id]?.packages ?? [])]
export const revert = (id: string) => set({ ...bench, drafts: without([id]), packages: returned([id]) })
/** Takes books off the deck, dropping their unsaved edits. What was unpacked into them goes back to waiting. */
export function closeBooks(ids: string[]) {
  const gone = new Set(ids)
  const open = bench.open.filter((k) => !gone.has(k))
  // The book in front gives way to the one that moves into its place.
  const at = bench.open.slice(0, bench.open.indexOf(bench.active)).filter((k) => !gone.has(k)).length
  const active = gone.has(bench.active) ? (open[Math.min(at, open.length - 1)] ?? '') : bench.active
  set({ ...bench, open, active, drafts: without(ids), packages: returned(ids) })
}
export const closeBook = (id: string) => closeBooks([id])
/** Saves the draft. False if it has no title yet. */
export function save(id: string) {
  const draft = bench.drafts[id]
  if (!draft) return true
  const record = recordOf(draft)
  if (!record.title) return false
  store.put('books', record)
  remember(id)
  set({ ...bench, drafts: without([id]) })
  return true
}

/** Moves books to the Recycle Bin, taking them off the bench first. */
export function deleteBooks(ids: string[]) {
  closeBooks(ids.filter((id) => bench.open.includes(id)))
  store.removeAll('books', ids)
}

/** Saves the same Intel on each book. A book with edits waiting gets it in those too, so saving keeps it. */
export function addIntel(ids: string[], via: Via) {
  const records = store.getSnapshot().data.books.records.filter((b) => ids.includes(b.id))
  const changed = withIntel(records, via)
  if (!changed.length) return
  const before = writtenAt('books')
  store.putAll('books', changed)
  const after = writtenAt('books')
  const drafts = { ...bench.drafts }
  for (const book of changed) {
    const d = drafts[book.id]
    if (!d) continue
    const added = book.vias[book.vias.length - 1]
    // A draft already behind the saved book stays behind, so saving it still asks first.
    const current = d.base === before.get(book.id)
    const at = current ? after.get(book.id)! : d.base
    drafts[book.id] = { ...d, base: at, book: { ...d.book, vias: [...d.book.vias, added], ...(current && { updatedAt: at }) } }
  }
  set({ ...bench, drafts })
}

export const deliverShipment = (shipment: Shipment) => set({ ...bench, view: 'packages', shipments: [...bench.shipments, shipment] })
export const discardShipment = (id: string) => set({ ...bench, shipments: bench.shipments.filter((s) => s.id !== id) })

const writtenAt = (kind: 'books' | 'awards') => new Map(store.getSnapshot().data[kind].records.map((r) => [r.id, r.updatedAt]))

/** Saves a whole list at once, without going by way of the bench. */
export function unpackShipment(id: string) {
  const shipment = bench.shipments.find((s) => s.id === id)
  if (!shipment) return
  const { created, changed, award } = plan(shipment, store.getSnapshot().data)
  if (award) store.put('awards', award.record)
  store.putAll('books', [...created, ...changed.map((c) => c.book)])
  const books = writtenAt('books')
  const unpacked: Unpacked = {
    name: shipment.name,
    created: created.map((b) => ({ id: b.id, at: books.get(b.id)! })),
    changed: changed.map((c) => ({ id: c.book.id, vias: c.vias, at: books.get(c.book.id)! })),
    ...(award && { award: { id: award.record.id, created: award.created, subPrizes: award.subPrizes, at: writtenAt('awards').get(award.record.id)! } }),
  }
  set({ ...bench, shipments: bench.shipments.filter((s) => s.id !== id), unpacked })
}

/** Takes the last unpacked list back. Returns how many records it left because they were edited since. */
export function undoUnpack() {
  if (!bench.unpacked) return 0
  const undo = reverse(bench.unpacked, store.getSnapshot().data)
  store.removeAll('books', undo.remove)
  if (undo.books.length) store.putAll('books', undo.books)
  if (undo.removeAward) store.remove('awards', undo.removeAward)
  if (undo.award) store.put('awards', undo.award)
  const gone = new Set(undo.remove)
  set({ ...bench, unpacked: undefined, open: bench.open.filter((k) => !gone.has(k) || bench.drafts[k]) })
  return undo.kept
}
