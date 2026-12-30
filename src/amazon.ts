// Reads one Amazon book page through a bookmarklet and hands it to the app in the address.
import { LANGUAGES, type Book, coverUrl, newBook, newEbook } from './model'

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

/** The catalog's book with what the new one adds: its ebooks and ways found, and anything left empty. */
export function addTo(target: Book, from: Book): Book {
  const links = new Set(target.ebooks.map((e) => e.link).filter(Boolean))
  const ebooks = [...target.ebooks, ...from.ebooks.filter((e) => !links.has(e.link))]
  return {
    ...target, ebooks, noEbook: ebooks.length ? false : target.noEbook, vias: [...target.vias, ...from.vias],
    ...(!target.author && from.author && { author: from.author }),
    ...(!target.language && from.language && { language: from.language }),
    ...(!target.description && from.description && { description: from.description }),
    // A cover link outranks the ebook link's cover, so it only goes on a book showing none.
    ...(!coverUrl(target) && from.cover && { cover: from.cover }),
  }
}
