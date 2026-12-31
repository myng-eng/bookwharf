// Web Courier's rules, apart from its windows: what arrives from a page and how it becomes a book.
import { readFound, toBook } from './amazon'
import { type AwardResult, type Book, type Via, isShortLink, newVia, tidyNames } from './model'
import { canTranslate } from './translate'

/** The websites it can read. Each has its own bookmark, so adding one leaves the others alone. */
export const SOURCES = [{ id: 'amazon', name: 'Amazon', brings: 'Books', pages: 'Book pages' }] as const
export type SourceId = (typeof SOURCES)[number]['id']

/** A book received and not yet saved. */
export interface Draft { source: SourceId; book: Book }

const ARRIVAL = '#/import/'
/** Null for an address that is not an arrival. `book` is null when nothing could be read from it. */
export function arrival(hash: string): { source: SourceId; book: Book | null } | null {
  if (!hash.startsWith(ARRIVAL)) return null
  const found = readFound(hash.slice(ARRIVAL.length))
  return { source: 'amazon', book: found && toBook(found) }
}

/** Where a book was found, as typed. Only the chosen kind counts, and only if something was filled in. */
export interface Found {
  kind: Via['type']
  note: string
  source: string
  link: string
  awardId: string
  year: string
  subPrize: string
  result: AwardResult
}
export const NOWHERE: Found = { kind: 'personal', note: '', source: '', link: '', awardId: '', year: '', subPrize: '', result: 'winner' }
export function viasOf(f: Found): Via[] {
  const via = newVia(f.kind)
  if (via.type === 'personal') return f.note.trim() ? [{ ...via, note: f.note.trim() }] : []
  if (via.type === 'social') return f.source.trim() || f.link.trim() ? [{ ...via, source: f.source.trim(), link: f.link.trim() }] : []
  return f.awardId ? [{ ...via, awardId: f.awardId, year: f.year.trim(), subPrize: f.subPrize.trim(), result: f.result }] : []
}

export const translatable = (book: Book) => canTranslate(book.language)
/** The original stays the main name, as in the catalog so far, and the English is kept beside it. */
export function withEnglish(book: Book, [title, author, description]: string[]): Book {
  return {
    ...book,
    altTitles: title ? [title, ...book.altTitles.slice(1)] : book.altTitles,
    altAuthors: author ? [author, ...book.altAuthors.slice(1)] : book.altAuthors,
    ...(description && { altDescription: description }),
  }
}

/** The record to save: ebooks take the names as edited, and blank or repeated names are dropped. */
export function finished(book: Book, found: Found, now = new Date().toISOString()): Book {
  const other = (alts: string[], main: string) => alts.filter((a) => a.trim() !== main.trim())
  const { title, author, language } = book
  const tidy = tidyNames({
    ...book,
    altTitles: other(book.altTitles, title), altAuthors: other(book.altAuthors, author),
    ebooks: book.ebooks.map((e) => ({ ...e, title, author, language })),
    vias: viasOf(found), createdAt: now, updatedAt: now,
  })
  if (!tidy.description?.trim()) delete tidy.description
  if (!tidy.altDescription?.trim() || tidy.altDescription === tidy.description) delete tidy.altDescription
  return tidy
}

export const shortLinkNote = (book: Book) =>
  book.ebooks.some((e) => isShortLink(e.link)) ? 'This short link gives no cover.' : ''
