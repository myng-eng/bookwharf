// A book has one title and one author, each written in several ways.
// The record keeps the first as `title` or `author`, the rest as alternatives, and labels beside them.
import { type Book, type NameKind, isLatin } from './model'

export const NAME_KINDS: Record<NameKind, string> = {
  original: 'Original', vi: 'Vietnamese', en: 'English', roman: 'Romanized', ml: 'ML', other: 'Other', '': 'Unlabelled',
}
export type Field = 'title' | 'author'
/** `paste` remembers what an ML paste replaced, for undo. */
export interface Row { text: string; kind: NameKind; shown: boolean; paste?: { text: string; was: string; before: NameKind } }
export type Pasted = 'ml' | 'catalog' | null

/** A row after its text changed. `pasted` is set only when a translation replaced the whole of it. */
export function retype(row: Row, text: string, pasted: Pasted): Row {
  if (pasted === 'ml') return { ...row, text, kind: 'ml', paste: { text, was: row.text, before: row.kind === 'ml' ? (row.paste?.before ?? '') : row.kind } }
  if (pasted === 'catalog' && row.kind === 'ml') return { ...row, text, kind: 'en' }
  if (row.paste && text === row.paste.was) return { ...row, text, kind: row.paste.before }
  if (text === row.paste?.text) return { ...row, text, kind: 'ml' }
  // Emptied, or started over from one letter: what is typed next is not the machine's.
  if (row.kind === 'ml' && text.length <= 1) return { ...row, text, kind: row.paste?.before ?? '' }
  return { ...row, text }
}

/** A name as a file on disk can carry it. */
export const diskName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
/** A name as a label shows it, without its extension or unsaved mark. */
export const bare = (label: string) => label.trim().replace(/ ●$/, '').replace(/\.(bk|awd|tre|bty)$/i, '')
const writes = (name: string, text: string) => name === text || diskName(name) === text

const FIELDS = {
  title: { alts: 'altTitles', kinds: 'titleKinds', shown: 'shownTitle' },
  author: { alts: 'altAuthors', kinds: 'authorKinds', shown: 'shownAuthor' },
} as const

/** Letters that only Vietnamese uses. Unmarked names such as "Kim Dung" cannot be told apart. */
const VIETNAMESE = /[ăđơưĂĐƠƯ\u1ea0-\u1ef9]/

export function rowsOf(book: Book, field: Field): Row[] {
  const { alts, kinds, shown } = FIELDS[field]
  const texts = [book[field], ...book[alts]]
  const labels = book[kinds] ?? {}
  // A Latin main name beside one in another script: the other script is how it was published.
  const script = isLatin(book[field]) ? texts.findIndex((t) => !isLatin(t)) : -1
  const picked = Math.max(0, texts.indexOf(book[shown] ?? book[field]))
  return texts.map((text, i) => ({
    text,
    kind: labels[text] ?? (VIETNAMESE.test(text) ? 'vi' : i === (script < 0 ? 0 : script) ? 'original' : ''),
    shown: i === picked,
  }))
}

/** The book with these names. The original leads, blank and repeated rows are dropped. */
export function withRows(book: Book, field: Field, rows: Row[]): Book {
  const { alts, kinds, shown } = FIELDS[field]
  const kept = rows.map((r) => ({ ...r, text: r.text.trim() })).filter((r, i, all) => r.text && all.findIndex((o) => o.text === r.text) === i)
  const main = kept.find((r) => r.kind === 'original') ?? kept.find((r) => r.kind !== 'ml') ?? kept[0]
  const picked = rows.find((r) => r.shown)?.text.trim()
  const next: Book = { ...book, [field]: main?.text ?? '', [alts]: kept.filter((r) => r !== main).map((r) => r.text) }
  if (kept.length) next[kinds] = Object.fromEntries(kept.map((r) => [r.text, r.kind]))
  else delete next[kinds]
  if (picked && picked !== main?.text && kept.some((r) => r.text === picked)) next[shown] = picked
  else delete next[shown]
  return next
}

/** The name to show: the one picked, or else the first. */
export function shownName(book: Book, field: Field): string {
  const { alts, shown } = FIELDS[field]
  const picked = book[shown]
  if (picked && (picked === book[field] || book[alts].includes(picked))) return picked
  return book[field] || book[alts].find((a) => a.trim()) || ''
}

/** The English name the catalog already holds for a title or an author written some other way. */
export function catalogEnglish(books: Book[], text: string): string | undefined {
  for (const field of ['title', 'author'] as const) {
    const { alts, kinds } = FIELDS[field]
    for (const book of books) {
      const names = [book[field], ...book[alts]]
      const found = names.find((n) => writes(n, text))
      if (found === undefined) continue
      const english = names.find((n) => n !== found && book[kinds]?.[n] === 'en')
      if (english) return english
    }
  }
}

/** Languages written in Latin letters, so that a title in them can be in the language of its book. */
const LATIN_WRITTEN = ['cs', 'da', 'de', 'es', 'fi', 'fr', 'hu', 'id', 'is', 'it', 'nl', 'no', 'pl', 'pt', 'ro', 'sv', 'tr', 'vi']

/** The language the catalog gives a name as it was published. An author in Latin letters tells nothing. */
export function catalogLanguage(books: Book[], text: string): string | undefined {
  for (const book of books) {
    const is = (main: string, kinds: Book['titleKinds']) => writes(main, text) || Object.entries(kinds ?? {}).some(([n, k]) => k === 'original' && writes(n, text))
    const title = is(book.title, book.titleKinds)
    const author = is(book.author, book.authorKinds)
    if (isLatin(text) ? title && LATIN_WRITTEN.includes(book.language) : (title || author) && book.language) return book.language
  }
}
