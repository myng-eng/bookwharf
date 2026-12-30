// Test only: reads one Amazon book page through a bookmarklet and hands it to the app in the address.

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

export function readFound(data: string): Found | null {
  try {
    const v: unknown = JSON.parse(decodeURIComponent(data))
    return v && typeof v === 'object' ? (v as Found) : null
  } catch {
    return null
  }
}
