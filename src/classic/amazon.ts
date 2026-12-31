// Reads one Amazon book page through a bookmarklet and hands it to the app in the address.
import { LANGUAGES, type Book, type EbookStatus, amazonCover, coverUrl, newBook, newEbook, tidyNames } from './model'

export interface Found {
  title?: string
  authors?: string[]
  format?: string
  language?: string
  isbn?: string
  code?: string
  store?: string
  url?: string
  description?: string
}

/* Runs on the Amazon page, so it is kept as text. No // comments and no % signs: a bookmark
   is one line, and the browser percent-decodes it. Amazon hides direction marks around the colons
   in its details list, hence the u200e and u200f. */
const READER = `
const text = (...list) => {
  for (const q of list) {
    const e = document.querySelector(q);
    const v = e && (e.innerText || e.textContent).trim();
    if (v) return v;
  }
  return '';
};
const tidy = (s) => (s || '').replace(/\\s+/g, ' ').trim();
const people = [...document.querySelectorAll('#bylineInfo .author')].map((e) => ({
  name: tidy((e.querySelector('a') || {}).textContent),
  role: tidy((e.querySelector('.contribution') || {}).textContent),
})).filter((p) => p.name);
const writers = people.filter((p) => /著|Author|作者|저자/i.test(p.role));
const code = (location.pathname.match(/(?:dp|product|ASIN|aw\\/d)\\/([A-Z0-9]{10})/) || [])[1] || '';
const details = tidy(text('#detailBullets_feature_div').replace(/[\\u200e\\u200f]/g, ''));
const detail = (label) => (details.match(new RegExp('(?:' + label + ') *: *([^ ]+)')) || [])[1] || '';
const found = {
  title: tidy(text('#productTitle', '#ebooksProductTitle', '#title')),
  authors: (writers.length ? writers : people).map((p) => p.name),
  format: /File size|ファイルサイズ/.test(details) ? 'Kindle' : /ISBN-1[03]/.test(details) ? 'Print' : '',
  language: detail('Language|言語'),
  isbn: detail('ISBN-13'),
  code,
  store: location.hostname,
  url: code ? location.origin + '/dp/' + code : location.href,
  description: text('#bookDescription_feature_div', '#productDescription').slice(0, 1500),
};
`

export const bookmarklet = (app: string) =>
  `javascript:(()=>{${READER}window.open(${JSON.stringify(app)} + '#/import/' + encodeURIComponent(JSON.stringify(found)), '_blank');})()`
    .replace(/\n\s*/g, ' ')

/** What the address holds, keeping only text: anyone can write a link like this. */
export function readFound(data: string): Found | null {
  try {
    const v = JSON.parse(decodeURIComponent(data)) as Record<string, unknown>
    if (!v || typeof v.title !== 'string' || !v.title.trim()) return null
    const text = (key: string) => (typeof v[key] === 'string' ? (v[key] as string).trim() : '')
    return {
      title: text('title'), format: text('format'), language: text('language'), store: text('store'),
      url: text('url'), description: text('description'),
      authors: Array.isArray(v.authors) ? v.authors.filter((a): a is string => typeof a === 'string') : [],
    }
  } catch {
    return null
  }
}

const LANGUAGE_BY_STORE: Record<string, string> = { jp: 'ja', com: 'en', uk: 'en', de: 'de', fr: 'fr', es: 'es', it: 'it' }

/** A new book filled from what was read. */
export function toBook(found: Found): Book {
  const book: Book = {
    ...newBook(),
    // Japanese titles often end with the imprint, such as (角川文庫). A volume such as (上) stays.
    title: (found.title ?? '').replace(/\s*[（(][^（()）]*(文庫|新書|ブックス|コミックス|books|japanese edition)[^（()）]*[)）]\s*$/i, ''),
    author: (found.authors ?? []).join(', '),
    // The page names the language in English or in that language; the store is the fallback.
    language: Object.keys(LANGUAGES).find((code) => code !== 'other'
      && [LANGUAGES[code], new Intl.DisplayNames(code, { type: 'language' }).of(code)].includes(found.language))
      ?? LANGUAGE_BY_STORE[(found.store ?? '').split('.').pop() ?? ''] ?? '',
  }
  if (found.description) book.description = found.description
  // Only a Kindle page is an ebook. Any other page still gives the cover.
  if (found.format === 'Kindle') book.ebooks = [{ ...newEbook(book), link: found.url ?? '' }]
  else if (found.url) book.cover = found.url
  return book
}

export type Side = 'mine' | 'theirs'
export const PICKED = ['title', 'author', 'language', 'cover', 'description'] as const

/** What to keep from each side when adding a read book to one in the catalog. */
export interface Picks {
  title: Side; author: Side; language: Side; cover: Side; description: Side
  /** Keep the title or author not picked as an alternative. */
  altTitle: boolean; altAuthor: boolean
  ebook: boolean; status: EbookStatus
}

/** What each side holds for a field, as compared and shown. */
export const fieldOf = (book: Book, field: (typeof PICKED)[number]) =>
  (field === 'cover' ? coverUrl(book) : book[field]) ?? ''

/** The book's own values are kept, and Amazon's fill what is empty. */
export function defaultPicks(target: Book, from: Book): Picks {
  const side = (f: (typeof PICKED)[number]): Side => (!fieldOf(target, f) && fieldOf(from, f) ? 'theirs' : 'mine')
  return {
    title: side('title'), author: side('author'), language: side('language'), cover: side('cover'), description: side('description'),
    altTitle: false, altAuthor: false, ebook: true, status: 'published',
  }
}

/** The new ebooks this book does not have yet, told apart by Amazon product. */
export function newEbooks(target: Book, from: Book) {
  const key = (link: string) => amazonCover(link) ?? link
  const have = new Set(target.ebooks.map((e) => e.link).filter(Boolean).map(key))
  return from.ebooks.filter((e) => !have.has(key(e.link)))
}

export function merge(target: Book, from: Book, picks: Picks): Book {
  const value = (f: 'title' | 'author' | 'language') => (picks[f] === 'theirs' ? from[f] : target[f])
  const alts = (main: 'title' | 'author', list: 'altTitles' | 'altAuthors', keep: boolean) => {
    const other = picks[main] === 'theirs' ? target[main] : from[main]
    return [...new Set([...target[list], ...from[list], ...(keep ? [other] : [])])].filter((a) => a && a !== value(main))
  }
  const added = picks.ebook ? newEbooks(target, from).map((e) => ({ ...e, status: picks.status })) : []
  const ebooks = [...target.ebooks, ...added]
  const description = picks.description === 'theirs' ? from.description : target.description
  const altDescription = target.altDescription ?? (picks.description === 'theirs' ? from.altDescription : undefined)
  // The page the other side's cover comes from: its cover link, or else its ebook.
  // A book showing no cover needs no cover link when an added ebook brings one.
  const brought = !coverUrl(target) && added.length > 0
  const cover = picks.cover === 'theirs' && !brought ? from.cover ?? from.ebooks[0]?.link : target.cover
  return tidyNames({
    ...target,
    title: value('title'), altTitles: alts('title', 'altTitles', picks.altTitle),
    author: value('author'), altAuthors: alts('author', 'altAuthors', picks.altAuthor),
    language: value('language'),
    ...(description && { description }),
    ...(altDescription && { altDescription }),
    ...(cover && { cover }),
    ebooks, noEbook: ebooks.length ? false : target.noEbook,
    vias: [...target.vias, ...from.vias],
    notes: [target.notes, from.notes].filter((n) => n.trim()).join('\n\n'),
  })
}
