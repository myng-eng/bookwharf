// List Clipper's rules, apart from its window: what a list's rows become, and what unpacking them would change.
// A source only has to give tables of text. Everything here works the same for all of them.
import type { Data } from './data'
import { type AwardResult, type Award, type Book, type Via, isLatin, newAward, newBook, newVia } from './model'

export const SOURCES = [
  { id: 'wikipedia', name: 'Wikipedia page' },
  { id: 'paste', name: 'Tables pasted from a web page' },
  { id: 'goodreads', name: 'Goodreads list (not yet)', later: true },
  { id: 'sheet', name: 'Spreadsheet file (not yet)', later: true },
] as const
export type SourceId = (typeof SOURCES)[number]['id']

export type ListType = Via['type']
export const ROLES = { '': 'Ignore', year: 'Year', author: 'Author', title: 'Title', english: 'English title', result: 'Result', subPrize: 'Sub prize' }
export type Role = keyof typeof ROLES

export interface Table {
  name: string
  /** What the page's headings say about every row. */
  subPrize: string
  year: string
  result: AwardResult
  header: string[]
  /** Each cell keeps one line for each visual line. */
  rows: string[][]
}
export interface Page {
  name: string
  native: string
  description: string
  link: string
  language: string
  tables: Table[]
}

/** A value for every row of a table. One that is filled wins over what was read. */
export const DETAILS = { subPrize: 'Sub prize', result: 'Result', language: 'Original language', year: 'Year', author: 'Author', note: 'Note' }
export type Detail = keyof typeof DETAILS
export type Details = Partial<Record<Detail, string>>

/** What was changed by hand on one row. */
export interface Fix {
  title?: string
  author?: string
  romanized?: string
  english?: string
  year?: string
  leftOut?: boolean
  /** A split cell that was looked at. */
  ok?: boolean
  /** The id of the book it is, or 'new' when it only shares a title with one. */
  same?: string
}
export interface Setup { use: boolean; roles: Role[]; details: Details; visited: boolean; fixes: Record<string, Fix> }

export function guessRole(header: string): Role {
  const h = header.toLowerCase()
  if (/english/.test(h)) return 'english'
  if (/^(award )?year|^年/.test(h)) return 'year'
  if (/winning|title|work|book|novel/.test(h)) return 'title'
  if (/author|winner|writer|nominee|recipient/.test(h)) return 'author'
  if (/result|status/.test(h)) return 'result'
  if (/categor|prize/.test(h)) return 'subPrize'
  return ''
}

export function setupFor(table: Table, language: string): Setup {
  const roles = table.header.map(guessRole)
  // Only one column can hold each thing.
  roles.forEach((role, i) => { if (role && roles.indexOf(role) !== i) roles[i] = '' })
  // A column with no header that is not the row number is usually a sub prize.
  table.header.forEach((h, i) => { if (!h && !roles.includes('subPrize') && table.rows.some((r) => /[a-z]{4}/i.test(r[i]))) roles[i] = 'subPrize' })
  const details: Details = {
    ...(table.subPrize && !roles.includes('subPrize') && { subPrize: table.subPrize }),
    ...(!roles.includes('result') && { result: table.result }),
    ...(language && { language }),
  }
  return { use: roles.includes('title'), roles, details, visited: false, fixes: {} }
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u

/** Splits a cell on commas and new lines that follow a closing bracket. */
export function splitWorks(text: string): string[] {
  const parts = ['']
  let depth = 0
  for (const ch of text) {
    if ('(（'.includes(ch)) depth++
    if (')）'.includes(ch)) depth--
    const last = parts.at(-1)!
    if (!depth && ',、\n'.includes(ch) && /[)）]\s*$/.test(last)) parts.push('')
    else parts[parts.length - 1] += ch === '\n' ? ' ' : ch
  }
  return parts.map((p) => p.trim()).filter(Boolean)
}

/** The text before the first bracket, and what each outermost bracket holds. */
function brackets(text: string) {
  const all = [...text]
  const groups: string[] = []
  let depth = 0, start = 0, first = -1
  all.forEach((ch, i) => {
    if ('(（'.includes(ch)) { if (!depth++) start = i }
    else if (')）'.includes(ch) && depth && !--depth) {
      if (first < 0) first = start
      groups.push(all.slice(start + 1, i).join(''))
    }
  })
  return { base: first < 0 ? text.trim() : all.slice(0, first).join('').trim(), groups }
}

/** A name as published, and how it reads in Latin letters, from "Romaji (原題)" or "原題 (Romaji)". */
export function readName(text: string): { name: string; romanized: string } {
  const [main, japanese] = text.replace(/\n/g, ' ').split(/\s*Japanese title\s*:\s*/)
  if (japanese !== undefined) return { name: brackets(japanese).groups.find((g) => CJK.test(g)) ?? brackets(japanese).base, romanized: main.trim() }
  const { base, groups } = brackets(main)
  const native = groups.find((g) => CJK.test(g))
  if (native) return { name: native.trim(), romanized: base }
  if (CJK.test(base)) return { name: base, romanized: groups.find((g) => isLatin(g) && /\p{L}/u.test(g))?.trim() ?? '' }
  return { name: main.trim(), romanized: '' }
}

const readResult = (text: string): AwardResult =>
  /long/i.test(text) ? 'longlisted' : /short|nomin|final|候補/i.test(text) ? 'shortlisted' : /win|won|受賞/i.test(text) ? 'winner' : ''

export interface Entry {
  key: string
  title: string
  romanized: string
  english: string
  author: string
  language: string
  year: string
  subPrize: string
  result: AwardResult
  note: string
  /** The row as it was on the page. */
  source: string
  split: boolean
  leftOut: boolean
  ok: boolean
  same?: string
}

export function readRows(table: Table, setup: Setup): { entries: Entry[]; noAward: number } {
  let noAward = 0
  const { details } = setup
  const entries = table.rows.flatMap((row, y) => {
    const get = (role: Role) => row[setup.roles.indexOf(role)] ?? ''
    const raw = get('title'), by = get('author')
    // One cell across both author and title is a remark, not a book.
    if ((raw && by === raw) || /no award|not awarded|該当作なし|受賞作なし/i.test(row.join(' ')) || (!raw && !by)) {
      noAward++
      return []
    }
    const works = raw ? splitWorks(raw) : ['']
    return works.map((work, w): Entry => {
      const key = `${y}.${w}`
      const fix = setup.fixes[key] ?? {}
      const title = readName(work)
      const author = readName(by)
      return {
        key,
        title: fix.title ?? title.name,
        romanized: fix.romanized ?? title.romanized,
        english: fix.english ?? (works.length === 1 ? get('english').replace(/\n/g, ' ') : ''),
        author: fix.author ?? (details.author || author.name),
        language: details.language ?? '',
        year: fix.year ?? (details.year || (get('year').match(/\d{4}/)?.[0] ?? table.year)),
        subPrize: details.subPrize || get('subPrize').replace(/\n/g, ' '),
        result: (details.result as AwardResult) || (get('result') ? readResult(get('result')) : table.result),
        note: details.note ?? '',
        source: row.map((c) => c.replace(/\n/g, ' ')).filter(Boolean).join(' | '),
        split: works.length > 1,
        leftOut: !!fix.leftOut,
        ok: !!fix.ok,
        same: fix.same,
      }
    })
  })
  return { entries, noAward }
}

const key = (text: string) => text.normalize('NFC').replace(/\s+/g, '').toLowerCase()
type Named = { title: string; romanized: string; english: string; author: string }
const titlesOf = (e: Named) => [e.title, e.romanized, e.english].map(key).filter(Boolean)

/** The books with this title, and among them the one by this author. */
function match(entry: Named, books: Book[]) {
  const titles = new Set(titlesOf(entry))
  // Different originals can be romanized alike, so where both sides have one, the originals must agree.
  const original = isLatin(entry.title) ? '' : key(entry.title)
  const titled = books.filter((b) => {
    const theirs = [b.title, ...b.altTitles]
    if (original && theirs.some((t) => !isLatin(t))) return theirs.some((t) => key(t) === original)
    return theirs.some((t) => titles.has(key(t)))
  })
  const author = key(entry.author)
  return { titled, own: titled.find((b) => [b.author, ...b.altAuthors].some((a) => key(a) === author)) }
}

export type Standing =
  | { kind: 'out' }
  | { kind: 'new' }
  | { kind: 'yours'; id: string }
  | { kind: 'check'; why: string; twin?: Book }

export function standing(entry: Entry, books: Book[]): Standing {
  if (entry.leftOut) return { kind: 'out' }
  if (!entry.title.trim()) return { kind: 'check', why: 'No title' }
  if (!entry.author.trim()) return { kind: 'check', why: 'No author' }
  if (entry.split && !entry.ok) return { kind: 'check', why: 'Split from one cell' }
  if (entry.same === 'new') return { kind: 'new' }
  if (entry.same && books.some((b) => b.id === entry.same)) return { kind: 'yours', id: entry.same }
  const { titled, own } = match(entry, books)
  if (own) return { kind: 'yours', id: own.id }
  if (titled.length) return { kind: 'check', why: 'Same title as yours', twin: titled[0] }
  return { kind: 'new' }
}

export interface AwardFacts { id: string; title: string; native: string; language: string; description: string; link: string }

export interface Item extends Omit<Entry, 'key' | 'source' | 'split' | 'leftOut' | 'ok'> { table: number }

/** What List Clipper sends to The Bindery: one package however many books it lists. */
export interface Shipment {
  id: string
  name: string
  type: ListType
  link: string
  /** For an award list. The id is one you have, or the one the new file will get. */
  award?: AwardFacts
  tables: { name: string; subPrize: string; out: number }[]
  items: Item[]
}

/** An award of yours under either of these names. */
export const awardNamed = (awards: Award[], ...names: string[]) => {
  const wanted = new Set(names.map(key).filter(Boolean))
  return awards.find((a) => [a.title, ...a.altTitles].some((t) => wanted.has(key(t))))
}

export function build(page: Page, setups: Setup[], type: ListType, award: AwardFacts | undefined, books: Book[]): Shipment {
  const used = page.tables.map((table, i) => ({ table, setup: setups[i] })).filter((t) => t.setup.use)
  const items: Item[] = []
  const tables = used.map(({ table, setup }, n) => {
    const { entries, noAward } = readRows(table, setup)
    let out = noAward
    for (const entry of entries) {
      const at = standing(entry, books).kind
      if (at === 'out' || at === 'check') out++
      else {
        const { key: _, source: __, split: ___, leftOut: ____, ok: _____, ...item } = entry
        items.push({ ...item, table: n })
      }
    }
    return { name: table.name, subPrize: setup.details.subPrize ?? '', out }
  })
  return { id: crypto.randomUUID(), name: award?.title || page.name, type, link: page.link, award: type === 'award' ? award : undefined, tables, items }
}

function bookFrom(item: Item): Book {
  const altTitles = [...new Set([item.romanized, item.english].map((t) => t.trim()))].filter((t) => t && t !== item.title)
  return {
    ...newBook(),
    title: item.title.trim(),
    author: item.author.trim(),
    language: item.language,
    altTitles,
    titleKinds: Object.fromEntries([[item.title.trim(), 'original'], ...altTitles.map((t) => [t, t === item.english.trim() ? 'en' : 'roman'])]),
    authorKinds: { [item.author.trim()]: 'original' },
  }
}

function viaFrom(shipment: Shipment, item: Item, awardId: string): Via {
  const via = newVia(shipment.type)
  if (via.type === 'award') return { ...via, awardId, year: item.year, subPrize: item.subPrize, result: item.result }
  if (via.type === 'social') return { ...via, source: item.note || shipment.name, link: shipment.link }
  return { ...via, note: item.note || shipment.name }
}
const sameVia = (a: Via, b: Via) => JSON.stringify({ ...a, id: '' }) === JSON.stringify({ ...b, id: '' })

export interface Count { listed: number; fresh: number; yours: number; out: number }
export interface Plan {
  /** New books, then books of yours that get an entry added. */
  created: Book[]
  changed: { book: Book; vias: string[] }[]
  /** The award file to write, if any, and the sub prizes it gains. */
  award?: { record: Award; created: boolean; subPrizes: string[] }
  tables: Count[]
}

/** What unpacking would do to the catalog as it is now. Nothing is written here. */
export function plan(shipment: Shipment, data: Data): Plan {
  const { books, awards } = { books: data.books.records, awards: data.awards.records }
  let award: Plan['award']
  let awardId = ''
  if (shipment.award) {
    const facts = shipment.award
    const have = awards.find((a) => a.id === facts.id) ?? awardNamed(awards, facts.title, facts.native)
    awardId = have?.id ?? facts.id
    const wanted = [...new Set(shipment.items.map((i) => i.subPrize).filter(Boolean))]
    const subPrizes = wanted.filter((s) => !have?.subPrizes.includes(s))
    if (!have) {
      const { id, title, native, language, description, link } = facts
      award = { created: true, subPrizes, record: { ...newAward(), id, title, altTitles: [native].filter((n) => n && n !== title), language, description, link, subPrizes } }
    } else if (subPrizes.length) award = { created: false, subPrizes, record: { ...have, subPrizes: [...have.subPrizes, ...subPrizes] } }
  }
  const created: Book[] = []
  const changed = new Map<string, { book: Book; vias: string[] }>()
  const tables: Count[] = shipment.tables.map((t) => ({ listed: t.out, fresh: 0, yours: 0, out: t.out }))
  for (const item of shipment.items) {
    const count = tables[item.table]
    count.listed++
    const via = viaFrom(shipment, item, awardId)
    const have = item.same === 'new' ? undefined : books.find((b) => b.id === item.same) ?? match(item, books).own
    if (have) {
      count.yours++
      const entry = changed.get(have.id) ?? { book: have, vias: [] }
      if (entry.book.vias.some((v) => sameVia(v, via))) continue
      changed.set(have.id, { book: { ...entry.book, vias: [...entry.book.vias, via] }, vias: [...entry.vias, via.id] })
    } else {
      count.fresh++
      // The same work in two tables is one book with two entries.
      let book = match(item, created).own
      if (!book) created.push((book = bookFrom(item)))
      if (!book.vias.some((v) => sameVia(v, via))) book.vias.push(via)
    }
  }
  return { created, changed: [...changed.values()], award, tables }
}

/** Enough to take one unpacking back. Each time is when the record was written. */
export interface Unpacked {
  name: string
  created: { id: string; at: string }[]
  changed: { id: string; vias: string[]; at: string }[]
  award?: { id: string; created: boolean; subPrizes: string[]; at: string }
}

export interface Reversal {
  remove: string[]
  books: Book[]
  removeAward?: string
  award?: Award
  /** Records edited since, which are left as they are. */
  kept: number
}

export function reverse(done: Unpacked, data: Data): Reversal {
  const books = new Map(data.books.records.map((b) => [b.id, b]))
  const out: Reversal = { remove: [], books: [], kept: 0 }
  for (const { id, at } of done.created) {
    const book = books.get(id)
    if (book?.updatedAt === at) out.remove.push(id)
    else if (book) out.kept++
  }
  for (const { id, vias, at } of done.changed) {
    const book = books.get(id)
    if (book?.updatedAt === at) out.books.push({ ...book, vias: book.vias.filter((v) => !vias.includes(v.id)) })
    else if (book) out.kept++
  }
  const award = done.award && data.awards.records.find((a) => a.id === done.award!.id)
  if (award && done.award) {
    const removed = new Set(out.remove)
    const undone = new Set(done.changed.flatMap((c) => (out.books.some((b) => b.id === c.id) ? c.vias : [])))
    const used = data.books.records.some((b) => !removed.has(b.id) && b.vias.some((v) => v.type === 'award' && v.awardId === award.id && !undone.has(v.id)))
    if (award.updatedAt !== done.award.at || (done.award.created && used)) out.kept++
    else if (done.award.created) out.removeAward = award.id
    else out.award = { ...award, subPrizes: award.subPrizes.filter((s) => !done.award!.subPrizes.includes(s)) }
  }
  return out
}
