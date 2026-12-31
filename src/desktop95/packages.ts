// A package is what Web Courier delivers: data about one book, not a file.
// Unpacking lays it onto a draft on the bench, marking what is new.
import { newEbooks } from './amazon'
import type { SourceId } from './courier'
import { type Book, LANGUAGES, coverUrl, linkedCover, sameTitle } from './model'
import { type Field, type Row, rowsOf } from './names'

export interface Package { id: string; source: SourceId; book: Book }

/** The values there is only one of. */
export type Single = 'language' | 'description' | 'cover'
export const SINGLES: Record<Single, string> = { language: 'Language', description: 'Description', cover: 'Cover link' }

/** What on a draft came from a package and is not saved yet. */
export interface Fresh { title: string[]; author: string[]; ebooks: string[]; fields: Single[] }
export const NOTHING: Fresh = { title: [], author: [], ebooks: [], fields: [] }

export interface Unpackable {
  book: Book
  titles: Row[]
  authors: Row[]
  fresh?: Fresh
  /** Values that differ from the book's own, which stay until one is chosen. */
  offers?: Partial<Record<Single, string>>
}

/** The book these most likely belong to: the same Amazon product, or else the same title. */
export function suggest(from: Book, books: Book[]): Book | undefined {
  return books.find((b) => from.ebooks.length > 0 && newEbooks(b, from).length < from.ebooks.length)
    ?? sameTitle(from, books)[0]
}

/** What a package holds, one line each. */
export function contentsOf(book: Book): { key: 'title' | 'author' | Single | 'ebook'; label: string; value: string }[] {
  return ([
    { key: 'title', label: 'Title', value: book.title },
    { key: 'author', label: 'Author', value: book.author },
    { key: 'language', label: 'Language', value: book.language && (LANGUAGES[book.language] ?? book.language) },
    { key: 'description', label: 'Description', value: book.description ?? '' },
    { key: 'cover', label: 'Cover link', value: book.cover ?? '' },
    { key: 'ebook', label: 'Ebook', value: book.ebooks.map((e) => e.link || 'Kindle edition').join(', ') },
  ] as const).filter((c) => c.value).map((c) => ({ ...c }))
}

export function without(book: Book, key: ReturnType<typeof contentsOf>[number]['key']): Book {
  if (key === 'ebook') return { ...book, ebooks: [] }
  if (key === 'description' || key === 'cover') {
    const next = { ...book }
    delete next[key]
    return next
  }
  return { ...book, [key]: '' }
}

/** Adds the package to the draft. Nothing already there is replaced. */
export function unpack<D extends Unpackable>(draft: D, from: Book): D {
  const fresh: Fresh = structuredClone(draft.fresh ?? NOTHING)
  const offers = { ...draft.offers }
  const book: Book = { ...draft.book }

  const names = (field: Field, rows: Row[]) => {
    const kept = rows.filter((r) => r.text.trim())
    const have = new Set(kept.map((r) => r.text.trim()))
    const added = (from[field] ? rowsOf(from, field) : []).filter((r) => r.text.trim() && !have.has(r.text.trim()))
    if (!added.length) return rows
    fresh[field].push(...added.map((r) => r.text))
    if (!kept.length) return added
    // The book's own labels stand: a second original would compete with the first.
    const original = kept.some((r) => r.kind === 'original')
    return [...kept, ...added.map((r) => ({ ...r, shown: false, kind: original && r.kind === 'original' ? '' as const : r.kind }))]
  }
  const titles = names('title', draft.titles)
  const authors = names('author', draft.authors)

  const one = (key: 'language' | 'description', theirs: string, mine: string[]) => {
    if (!theirs || mine.includes(theirs)) return
    if (mine.some(Boolean)) offers[key] = theirs
    else {
      book[key] = theirs
      fresh.fields.push(key)
    }
  }
  one('language', from.language, [book.language])
  one('description', from.description ?? '', [book.description ?? '', book.altDescription ?? ''])

  // Judged before the ebooks arrive, since a new ebook may bring a cover of its own.
  const mine = coverUrl(book)
  const theirs = linkedCover(from.cover ?? '')
  if (theirs && theirs !== mine) {
    if (mine) offers.cover = from.cover
    else {
      book.cover = from.cover
      fresh.fields.push('cover')
    }
  }

  const ebooks = newEbooks(book, from)
  if (ebooks.length) {
    book.ebooks = [...book.ebooks, ...ebooks]
    book.noEbook = false
    fresh.ebooks.push(...ebooks.map((e) => e.id))
  }
  return { ...draft, book, titles, authors, fresh, offers }
}

export const isEmpty = (d: Unpackable) =>
  !Object.values(d.fresh ?? NOTHING).some((list) => list.length) && !Object.keys(d.offers ?? {}).length
