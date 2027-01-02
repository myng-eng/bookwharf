export type EbookStatus = 'unavailable' | 'published' | 'sailed'
export type Availability = 'uncharted' | 'landlocked' | 'inharbor' | 'sailed'
export type AwardResult = 'winner' | 'shortlisted' | 'longlisted' | ''
export type ViewMode = 'original' | 'latin'

/** '' is a name not yet labelled. */
export type NameKind = 'original' | 'vi' | 'en' | 'roman' | 'other' | ''

export interface Titled {
  title: string
  altTitles: string[]
  /** What each name is, by its text. See names.ts. */
  titleKinds?: Record<string, NameKind>
  /** The names a machine translated, whatever their language. They are trusted least. */
  machineTitles?: string[]
}

export interface Named extends Titled {
  author: string
  altAuthors: string[]
  authorKinds?: Record<string, NameKind>
  machineAuthors?: string[]
  language: string
}

export interface Ebook extends Named {
  id: string
  status: EbookStatus
  link: string
}

export type Via =
  | { id: string; type: 'award'; awardId: string; year: string; subPrize: string; result: AwardResult }
  | { id: string; type: 'social'; source: string; link: string }
  | { id: string; type: 'personal'; note: string }

export interface Stamped {
  id: string
  createdAt: string
  updatedAt: string
}

export interface Book extends Named, Stamped {
  /** An image or Amazon page to take the cover from, when the ebook links do not give the right one. */
  cover?: string
  description?: string
  /** The description in another language, usually English. */
  altDescription?: string
  noEbook: boolean
  vias: Via[]
  ebooks: Ebook[]
  notes: string
  /** The name picked to be shown, when it is not the first. */
  shownTitle?: string
  shownAuthor?: string
}

export interface Award extends Titled, Stamped {
  language: string
  subPrizes: string[]
  description: string
  link: string
}

export const AVAILABILITY: { key: Availability; label: string; meaning: string }[] = [
  { key: 'uncharted', label: 'Uncharted', meaning: 'Ship not checked yet' },
  { key: 'landlocked', label: 'No Ship', meaning: 'No ship carries it, or every ship evaded' },
  { key: 'inharbor', label: 'Ship Sighted', meaning: 'At least one ship sighted' },
  { key: 'sailed', label: 'Treasure Home', meaning: 'You have a copy' },
]
export const EBOOK_STATUS: Record<EbookStatus, string> = {
  unavailable: 'Evaded',
  published: 'Sighted',
  sailed: 'Captured',
}
/** An empty result means "Not set". */
export const RESULTS: Record<Exclude<AwardResult, ''>, string> = {
  winner: 'Winner',
  shortlisted: 'Shortlisted',
  longlisted: 'Longlisted',
}
export const VIA_TYPES: Record<Via['type'], string> = {
  award: 'Bounty List',
  social: 'Tavern Rumour',
  personal: "Captain's Hunch",
}
export const LANGUAGES: Record<string, string> = {
  en: 'English', vi: 'Vietnamese', ja: 'Japanese', 'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)', ko: 'Korean', ar: 'Arabic', bn: 'Bengali', cs: 'Czech',
  da: 'Danish', nl: 'Dutch', fi: 'Finnish', fr: 'French', de: 'German', el: 'Greek', he: 'Hebrew',
  hi: 'Hindi', hu: 'Hungarian', is: 'Icelandic', id: 'Indonesian', it: 'Italian', no: 'Norwegian',
  fa: 'Persian', pl: 'Polish', pt: 'Portuguese', ro: 'Romanian', ru: 'Russian', es: 'Spanish',
  sv: 'Swedish', th: 'Thai', tr: 'Turkish', uk: 'Ukrainian', ur: 'Urdu', other: 'Other',
}
export const languageName = (code: string) => LANGUAGES[code] ?? code

/** A language is not a country, so each gets the flag of one country that speaks it. */
const FLAG_COUNTRY: Record<string, string> = {
  en: 'gb', vi: 'vn', ja: 'jp', 'zh-Hans': 'cn', 'zh-Hant': 'tw', ko: 'kr', ar: 'sa', bn: 'bd', cs: 'cz',
  da: 'dk', nl: 'nl', fi: 'fi', fr: 'fr', de: 'de', el: 'gr', he: 'il', hi: 'in', hu: 'hu', is: 'is', id: 'id',
  it: 'it', no: 'no', fa: 'ir', pl: 'pl', pt: 'pt', ro: 'ro', ru: 'ru', es: 'es', sv: 'se', th: 'th', tr: 'tr',
  uk: 'ua', ur: 'pk',
}
/** ISO country code of the flag to show for a language. */
export const languageFlag = (code: string): string | undefined => FLAG_COUNTRY[code]

/** First match wins: a copy in hand outranks a published edition. */
export function availability(book: Pick<Book, 'ebooks' | 'noEbook'>): Availability {
  if (book.ebooks.some((e) => e.status === 'sailed')) return 'sailed'
  if (book.ebooks.some((e) => e.status === 'published')) return 'inharbor'
  return book.ebooks.length > 0 || book.noEbook ? 'landlocked' : 'uncharted'
}

/** True when every letter is Latin script. Vietnamese counts; digits and punctuation are ignored. */
export const isLatin = (text: string) => !/(?!\p{Script=Latin})\p{L}/u.test(text)

export interface Shown {
  text: string
  noLatin: boolean
}
/** In the Latin view a non-Latin name gives way to the first Latin alternative. */
function pick(main: string, alts: string[], mode: ViewMode, machine: string[] = []): Shown {
  const text = main || (alts.find((a) => a.trim()) ?? '')
  if (mode === 'original' || (main && isLatin(main))) return { text, noLatin: false }
  const all = alts.filter((a) => a.trim() && isLatin(a))
  const latin = all.find((a) => !machine.includes(a)) ?? all[0]
  return latin ? { text: latin, noLatin: false } : { text, noLatin: !isLatin(text) }
}
export const shownTitle = (r: Titled, mode: ViewMode) => pick(r.title, r.altTitles, mode, r.machineTitles)
export const shownAuthor = (r: Named, mode: ViewMode) => pick(r.author, r.altAuthors, mode, r.machineAuthors)

const filled = (alts: string[]) => alts.map((a) => a.trim()).filter(Boolean)
/** Drops the alternative names left blank in the form. */
export function tidyNames<T extends Book | Award>(record: T): T {
  const names = <R extends Titled>(r: R): R => ({
    ...r, altTitles: filled(r.altTitles),
    ...('altAuthors' in r && { altAuthors: filled(r.altAuthors as string[]) }),
  })
  return 'ebooks' in record ? { ...names(record), ebooks: record.ebooks.map(names) } : names(record)
}

/** Language tag for a piece of text, so shared Han characters use the right regional glyphs. */
export function textLang(text: string, language: string): string | undefined {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja'
  if (/\p{Script=Hangul}/u.test(text)) return 'ko'
  if (/\p{Script=Han}/u.test(text)) return /^(ja|zh|ko)/.test(language) ? language : 'zh'
  return isLatin(text) || language === 'other' ? undefined : language || undefined
}

/** Lowercase with accents removed, so "nguyen" finds "Nguyễn". */
export const fold = (text: string) =>
  text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd')

export const safeUrl = (url: string) => (/^https?:\/\//i.test(url.trim()) ? url.trim() : undefined)

const hostAndPath = (link: string) => {
  try {
    const { hostname, pathname } = new URL(link.trim())
    return { hostname, pathname }
  } catch {
    return undefined
  }
}

/** Share links such as amzn.asia/d/... carry no product code, and Amazon lets no page follow them. */
export const isShortLink = (link: string) => /^(amzn\.[a-z]+|a\.co)$/.test(hostAndPath(link)?.hostname ?? '')

const isAmazon = (link: string) => /(^|\.)amazon(\.[a-z]{2,3}){1,2}$/.test(hostAndPath(link)?.hostname ?? '')

/** The cover image for an Amazon product page, from the product code in its address. */
export function amazonCover(link: string) {
  const url = hostAndPath(link)
  if (!url || !isAmazon(link)) return undefined
  const code = url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d|o\/ASIN|exec\/obidos\/ASIN)\/([A-Z0-9]{10})(?=\/|$)/i)?.[1]
  return code && `https://images-na.ssl-images-amazon.com/images/P/${code.toUpperCase()}.01._SCLZZZZZZZ_.jpg`
}

/** The image a cover link gives. Any link that is not to Amazon is taken to be the image itself. */
export function linkedCover(link: string) {
  const url = safeUrl(link)
  if (!url || isShortLink(url)) return undefined
  return amazonCover(url) ?? (isAmazon(url) ? undefined : url)
}

/** The book's own cover link first, then the first ebook link that names a product. */
export function coverUrl(book: Book) {
  return linkedCover(book.cover ?? '') ?? book.ebooks.map((e) => amazonCover(e.link)).find(Boolean)
}

const newId = () => crypto.randomUUID()

const blankNames = (): Named => ({ title: '', altTitles: [], author: '', altAuthors: [], language: '' })
export function newBook(): Book {
  const now = new Date().toISOString()
  return { id: newId(), ...blankNames(), noEbook: false, vias: [], ebooks: [], notes: '', createdAt: now, updatedAt: now }
}
export function newAward(): Award {
  const now = new Date().toISOString()
  return {
    id: newId(), title: '', altTitles: [], language: '',
    subPrizes: [], description: '', link: '', createdAt: now, updatedAt: now,
  }
}
export function newEbook({ title, altTitles, author, altAuthors, language }: Named): Ebook {
  return {
    id: newId(), title, altTitles: [...altTitles], author, altAuthors: [...altAuthors], language,
    status: 'published', link: '',
  }
}
export function newVia(type: Via['type']): Via {
  const id = newId()
  if (type === 'award') return { id, type, awardId: '', year: '', subPrize: '', result: 'winner' }
  if (type === 'social') return { id, type, source: '', link: '' }
  return { id, type, note: '' }
}

export const sameVia = (a: Via, b: Via) => JSON.stringify({ ...a, id: '' }) === JSON.stringify({ ...b, id: '' })
/** The books that lack this Intel, each with its own copy of it. */
export const withIntel = (books: Book[], via: Via): Book[] =>
  books.filter((b) => !b.vias.some((v) => sameVia(v, via))).map((b) => ({ ...b, vias: [...b.vias, { ...via, id: newId() }] }))

const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
/** One new book per non-blank line, each with its own copy of the vias. The first line counts as newest. */
export function bulkBooks(titles: string, language: string, vias: Via[], now = Date.now()): Book[] {
  return lines(titles).map((title, i) => {
    const at = new Date(now - i).toISOString()
    return { ...newBook(), title, language, vias: vias.map((v) => ({ ...v, id: newId() })), createdAt: at, updatedAt: at }
  })
}
const titleKey = (t: string) => t.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
/** Other books sharing a title or alt title with this one. */
export function sameTitle(book: Book, books: Book[]): Book[] {
  const keys = new Set([book.title, ...book.altTitles].map(titleKey).filter(Boolean))
  return books.filter((b) => b.id !== book.id && [b.title, ...b.altTitles].some((t) => keys.has(titleKey(t))))
}
/** Titles that the catalog already has, or that are listed twice. Accents count, unlike in search. */
export function repeatedTitles(titles: string, books: Book[]): string[] {
  const seen = new Set(books.flatMap((b) => [b.title, ...b.altTitles]).map(titleKey))
  const found = new Map<string, string>()
  for (const title of lines(titles)) {
    const k = titleKey(title)
    if (seen.has(k)) found.set(k, title)
    seen.add(k)
  }
  return [...found.values()]
}

export interface Filters {
  query: string
  language: string
  via: string
  award: string
  year: string
  result: string
  /** An availability, or '' for every book. */
  status: Availability | ''
  sort: 'added' | 'title' | 'author'
  reverse: boolean
}
export const NO_FILTERS: Filters = {
  query: '', language: '', via: '', award: '', year: '', result: '', status: '', sort: 'added', reverse: false,
}

export function selectBooks(books: Book[], awards: Award[], f: Filters, mode: ViewMode): Book[] {
  const awardText = new Map(awards.map((a) => [a.id, [a.title, ...a.altTitles].join(' ')]))
  const words = fold(f.query).split(/\s+/).filter(Boolean)
  const kept = books.filter((b) => {
    if (f.status && availability(b) !== f.status) return false
    if (f.language && b.language !== f.language && !b.ebooks.some((e) => e.language === f.language)) return false
    // One via has to satisfy every via filter, so "2024 winner" cannot match two different awards.
    const wantsAward = f.award || f.year || f.result
    if ((f.via || wantsAward) && !b.vias.some((v) =>
      (!f.via || v.type === f.via) &&
      (!wantsAward || (v.type === 'award' &&
        (!f.award || v.awardId === f.award) && (!f.year || v.year === f.year) && (!f.result || v.result === f.result)))
    )) return false
    if (!words.length) return true
    const hay = fold([
      ...[b, ...b.ebooks].flatMap((r) => [r.title, ...r.altTitles, r.author, ...r.altAuthors]),
      ...b.vias.map((v) => (v.type === 'award' ? awardText.get(v.awardId) ?? '' : '')),
    ].join(' '))
    return words.every((w) => hay.includes(w))
  })
  const way = f.reverse ? -1 : 1
  // A book with nothing to sort by stays last in either direction.
  const byText = (get: (b: Book) => string) => (a: Book, b: Book) =>
    Number(!get(a)) - Number(!get(b)) || way * get(a).localeCompare(get(b))
  if (f.sort === 'title') return kept.sort(byText((b) => shownTitle(b, mode).text))
  if (f.sort === 'author') return kept.sort(byText((b) => shownAuthor(b, mode).text))
  return kept.sort((a, b) => way * b.createdAt.localeCompare(a.createdAt))
}

export type GroupBy = 'none' | 'status' | 'year' | 'language' | 'author'
export interface Group { key: string; name: string; tone?: Availability; books: Book[] }
/** The sections of the Books page. Books keep their sorted order inside each; empty sections are left out. */
export function groupBooks(books: Book[], by: Exclude<GroupBy, 'none'>, mode: ViewMode): Group[] {
  if (by === 'status') {
    return AVAILABILITY.map((a) => ({ key: `status:${a.key}`, name: a.label, tone: a.key, books: books.filter((b) => availability(b) === a.key) }))
      .filter((g) => g.books.length)
  }
  // A book with several award years sits under its latest.
  const valueOf = (b: Book) => {
    if (by === 'language') return b.language ? languageName(b.language) : ''
    if (by === 'author') return shownAuthor(b, mode).text
    return b.vias.flatMap((v) => (v.type === 'award' && v.year ? [`${v.year}`] : [])).sort().reverse()[0] ?? ''
  }
  const found = new Map<string, Book[]>()
  for (const book of books) found.set(valueOf(book), [...(found.get(valueOf(book)) ?? []), book])
  const unset = { year: 'No award year', language: 'Language not set', author: 'Author not set' }[by]
  // Newest year first, names from A; books with nothing to go by come last.
  return [...found]
    .sort(([a], [b]) => Number(!a) - Number(!b) || (by === 'year' ? b.localeCompare(a) : a.localeCompare(b)))
    .map(([value, books]) => ({ key: `${by}:${value}`, name: value || unset, books }))
}

/** The letter a name is filed under on the A to Z rail; '#' for anything that does not start with one. */
export const initial = (text: string) => {
  const first = fold(text).trim()[0] ?? ''
  return /[a-z]/.test(first) ? first.toUpperCase() : '#'
}

export interface AwardFilters {
  query: string
  language: string
  year: string
  sort: 'title' | 'books' | 'added'
  reverse: boolean
}
export const NO_AWARD_FILTERS: AwardFilters = { query: '', language: '', year: '', sort: 'title', reverse: false }

export const booksOf = (books: Book[], awardId: string) =>
  books.filter((b) => b.vias.some((v) => v.type === 'award' && v.awardId === awardId))

export function selectAwards(awards: Award[], books: Book[], f: AwardFilters, mode: ViewMode): Award[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean)
  const count = new Map(awards.map((a) => [a.id, booksOf(books, a.id).length]))
  const kept = awards.filter((a) => {
    if (f.language && a.language !== f.language) return false
    if (f.year && !books.some((b) => b.vias.some((v) => v.type === 'award' && v.awardId === a.id && v.year === f.year))) return false
    const hay = fold([a.title, ...a.altTitles, a.description, ...a.subPrizes].join(' '))
    return words.every((w) => hay.includes(w))
  })
  const byTitle = (a: Award, b: Award) => shownTitle(a, mode).text.localeCompare(shownTitle(b, mode).text)
  if (f.sort === 'books') kept.sort((a, b) => count.get(b.id)! - count.get(a.id)! || byTitle(a, b))
  else if (f.sort === 'added') kept.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  else kept.sort(byTitle)
  return f.reverse ? kept.reverse() : kept
}

/** The sections of the Awards page, in the order they are shown. */
export function awardGroups(shown: Award[], books: Book[]) {
  const used = (a: Award) => booksOf(books, a.id).length > 0
  return [
    { key: 'with', name: 'With books', awards: shown.filter(used) },
    { key: 'without', name: 'No books yet', awards: shown.filter((a) => !used(a)) },
  ]
}

/** The main and alternative names other than the one shown. */
export const otherNames = (main: string, alts: string[], shown: string) =>
  [...new Set([main, ...alts])].filter((name) => name.trim() && name !== shown)
