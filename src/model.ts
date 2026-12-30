export type EbookStatus = 'unavailable' | 'published' | 'sailed'
export type Availability = 'unknown' | 'landlocked' | 'onshelf' | 'sailed'
export type AwardResult = 'winner' | 'shortlisted' | 'longlisted'
export type ViewMode = 'original' | 'latin'

export interface Titled {
  title: string
  titleLatin: boolean
  altTitle: string
  altTitleLatin: boolean
}

export interface Named extends Titled {
  author: string
  authorLatin: boolean
  altAuthor: string
  altAuthorLatin: boolean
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
  noEbook: boolean
  vias: Via[]
  ebooks: Ebook[]
  notes: string
}

export interface Award extends Titled, Stamped {
  language: string
  subPrizes: string[]
  description: string
  link: string
}

export const AVAILABILITY: { key: Availability; label: string; meaning: string }[] = [
  { key: 'unknown', label: 'Unknown', meaning: 'Ebook not checked yet' },
  { key: 'landlocked', label: 'Landlocked', meaning: 'No ebook to buy' },
  { key: 'onshelf', label: 'On shelf', meaning: 'At least one ebook published' },
  { key: 'sailed', label: 'Sailed', meaning: 'You have a copy' },
]
export const EBOOK_STATUS: Record<EbookStatus, string> = {
  unavailable: 'Unavailable',
  published: 'Published',
  sailed: 'Sailed',
}
export const RESULTS: Record<AwardResult, string> = {
  winner: 'Winner',
  shortlisted: 'Shortlisted',
  longlisted: 'Longlisted',
}
export const VIA_TYPES: Record<Via['type'], string> = {
  award: 'Award',
  social: 'Social media',
  personal: 'Personal interest',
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

/** First match wins: a copy in hand outranks a published edition. */
export function availability(book: Pick<Book, 'ebooks' | 'noEbook'>): Availability {
  if (book.ebooks.some((e) => e.status === 'sailed')) return 'sailed'
  if (book.ebooks.some((e) => e.status === 'published')) return 'onshelf'
  return book.ebooks.length > 0 || book.noEbook ? 'landlocked' : 'unknown'
}

/** True when every letter is Latin script. Vietnamese counts; digits and punctuation are ignored. */
export const isLatin = (text: string) => !/(?!\p{Script=Latin})\p{L}/u.test(text)

/** Keeps the flag in step with the text until it has been changed by hand. */
export const nextLatinFlag = (before: string, flag: boolean, after: string) =>
  !before || flag === isLatin(before) ? isLatin(after) : flag

export interface Shown {
  text: string
  noLatin: boolean
}
function pick(main: string, mainLatin: boolean, alt: string, altLatin: boolean, mode: ViewMode): Shown {
  if (mode === 'original' || mainLatin || !main) return { text: main || alt, noLatin: false }
  if (alt && altLatin) return { text: alt, noLatin: false }
  return { text: main, noLatin: true }
}
export const shownTitle = (r: Titled, mode: ViewMode) =>
  pick(r.title, r.titleLatin, r.altTitle, r.altTitleLatin, mode)
export const shownAuthor = (r: Named, mode: ViewMode) =>
  pick(r.author, r.authorLatin, r.altAuthor, r.altAuthorLatin, mode)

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

export const newId = () => crypto.randomUUID()

const blankNames = {
  title: '', titleLatin: true, altTitle: '', altTitleLatin: true,
  author: '', authorLatin: true, altAuthor: '', altAuthorLatin: true, language: '',
}
export function newBook(): Book {
  const now = new Date().toISOString()
  return { id: newId(), ...blankNames, noEbook: false, vias: [], ebooks: [], notes: '', createdAt: now, updatedAt: now }
}
export function newAward(): Award {
  const now = new Date().toISOString()
  return {
    id: newId(), title: '', titleLatin: true, altTitle: '', altTitleLatin: true, language: '',
    subPrizes: [], description: '', link: '', createdAt: now, updatedAt: now,
  }
}
export function newEbook(book: Named): Ebook {
  const names = Object.fromEntries(
    Object.keys(blankNames).map((k) => [k, book[k as keyof Named]]),
  ) as unknown as Named
  return { id: newId(), ...names, status: 'published', link: '' }
}
export function newVia(type: Via['type']): Via {
  const id = newId()
  if (type === 'award') return { id, type, awardId: '', year: '', subPrize: '', result: 'winner' }
  if (type === 'social') return { id, type, source: '', link: '' }
  return { id, type, note: '' }
}

export interface Filters {
  query: string
  language: string
  via: string
  award: string
  year: string
  result: string
  sort: 'added' | 'title' | 'author'
}
export const NO_FILTERS: Filters = {
  query: '', language: '', via: '', award: '', year: '', result: '', sort: 'added',
}

export function selectBooks(books: Book[], awards: Award[], f: Filters, mode: ViewMode): Book[] {
  const awardText = new Map(awards.map((a) => [a.id, `${a.title} ${a.altTitle}`]))
  const words = fold(f.query).split(/\s+/).filter(Boolean)
  const kept = books.filter((b) => {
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
      ...[b, ...b.ebooks].flatMap((r) => [r.title, r.altTitle, r.author, r.altAuthor]),
      ...b.vias.map((v) => (v.type === 'award' ? awardText.get(v.awardId) ?? '' : '')),
    ].join(' '))
    return words.every((w) => hay.includes(w))
  })
  const byText = (get: (b: Book) => string) => (a: Book, b: Book) =>
    Number(!get(a)) - Number(!get(b)) || get(a).localeCompare(get(b))
  if (f.sort === 'title') return kept.sort(byText((b) => shownTitle(b, mode).text))
  if (f.sort === 'author') return kept.sort(byText((b) => shownAuthor(b, mode).text))
  return kept.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export interface AwardFilters {
  query: string
  language: string
  year: string
  sort: 'title' | 'books' | 'added'
}
export const NO_AWARD_FILTERS: AwardFilters = { query: '', language: '', year: '', sort: 'title' }

export const booksOf = (books: Book[], awardId: string) =>
  books.filter((b) => b.vias.some((v) => v.type === 'award' && v.awardId === awardId))

export function selectAwards(awards: Award[], books: Book[], f: AwardFilters, mode: ViewMode): Award[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean)
  const count = new Map(awards.map((a) => [a.id, booksOf(books, a.id).length]))
  const kept = awards.filter((a) => {
    if (f.language && a.language !== f.language) return false
    if (f.year && !books.some((b) => b.vias.some((v) => v.type === 'award' && v.awardId === a.id && v.year === f.year))) return false
    const hay = fold([a.title, a.altTitle, a.description, ...a.subPrizes].join(' '))
    return words.every((w) => hay.includes(w))
  })
  const byTitle = (a: Award, b: Award) => shownTitle(a, mode).text.localeCompare(shownTitle(b, mode).text)
  if (f.sort === 'books') return kept.sort((a, b) => count.get(b.id)! - count.get(a.id)! || byTitle(a, b))
  if (f.sort === 'added') return kept.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return kept.sort(byTitle)
}
