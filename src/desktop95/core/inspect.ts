// Hull Inspection: what looks wrong in the catalog. It only reports. What a book still lacks is work.ts's job.
import type { Data } from './data'
import { type Book, amazonCover, fold, safeUrl } from './model'
import { shownName } from './names'

export const CHECKS = {
  twice: 'Anything recorded twice',
  details: 'Missing author, title or language',
  links: 'Badly written links',
  intel: 'Intel and awards',
}
export type Check = keyof typeof CHECKS

export interface Problem {
  text: string
  note: string
  /** The book to open. An award problem has none. */
  bookId?: string
}
export interface Finding { title: string; problems: Problem[] }

const key = (text: string) => fold(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
const keys = (texts: string[]) => new Set(texts.map(key).filter(Boolean))
/** Word order is ignored, so that family name first and last agree. */
const nameKeys = (texts: string[]) => new Set(texts.map((t) => key(t).split(' ').sort().join(' ')).filter(Boolean))
const shares = (a: Set<string>, b: Set<string>) => [...a].some((k) => b.has(k))
/** A missing author cannot tell two books apart. */
const agree = (a: Set<string>, b: Set<string>) => !a.size || !b.size || shares(a, b)
/** The Amazon product a link names, if it names one. */
const product = (link = '') => amazonCover(link)

const wellFormed = (link: string) => {
  const url = safeUrl(link)
  if (!url || /\s/.test(url)) return false
  try {
    return !!new URL(url).hostname
  } catch {
    return false
  }
}

const bookName = (b: Book) => shownName(b, 'title') || 'Untitled'

function facts(b: Book) {
  const titles = keys([b.title, ...b.altTitles])
  return {
    b, titles,
    authors: nameKeys([b.author, ...b.altAuthors]),
    // A ship's title counts only when it differs from its book's own: that is a translation.
    shipTitles: new Set([...keys(b.ebooks.flatMap((e) => [e.title, ...e.altTitles]))].filter((k) => !titles.has(k))),
    anyAuthor: nameKeys([b, ...b.ebooks].flatMap((n) => [n.author, ...n.altAuthors])),
    products: new Set([b.cover, ...b.ebooks.map((e) => e.link)].flatMap((l) => product(l) ?? [])),
  }
}

function booksTwice(books: Book[]): Problem[] {
  const all = [...books].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(facts)
  const found: Problem[] = []
  // The later record of a pair is the one named first and opened: it is the likelier stray.
  all.forEach((y, i) => all.slice(0, i).forEach((x) => {
    const row = (one: Book, other: Book, why: string) =>
      found.push({ text: bookName(one), note: `${why} "${bookName(other)}"`, bookId: one.id })
    if (shares(y.titles, x.titles) && agree(y.authors, x.authors)) row(y.b, x.b, 'Same title as')
    else if (shares(y.products, x.products)) row(y.b, x.b, 'Same Amazon product as')
    else if (shares(y.titles, x.shipTitles) && agree(y.authors, x.anyAuthor)) row(y.b, x.b, 'Its title is that of a ship of')
    else if (shares(x.titles, y.shipTitles) && agree(x.authors, y.anyAuthor)) row(x.b, y.b, 'Its title is that of a ship of')
  }))
  return found
}

function shipsTwice(books: Book[]): Problem[] {
  return books.flatMap((b) => b.ebooks.flatMap((e, i) => {
    const again = b.ebooks.slice(0, i).some((o) => {
      if (e.link.trim() && e.link.trim() === o.link.trim()) return true
      if (product(e.link) && product(e.link) === product(o.link)) return true
      // Two links to different places may be two editions. Without one, language and title are all there is.
      return (!e.link.trim() || !o.link.trim()) && e.language === o.language &&
        shares(keys([e.title, ...e.altTitles]), keys([o.title, ...o.altTitles]))
    })
    return again ? [{ text: bookName(b), note: `Ship listed twice: ${e.title || 'Untitled'}`, bookId: b.id }] : []
  }))
}

function awardsTwice({ awards }: Data): Problem[] {
  const all = awards.records.map((a) => ({ a, titles: keys([a.title, ...a.altTitles]) }))
  return all.flatMap((y, i) => all.slice(0, i)
    .filter((x) => shares(x.titles, y.titles) && (!x.a.language || !y.a.language || x.a.language === y.a.language))
    .map((x) => ({ text: y.a.title || y.a.altTitles[0], note: `Same name as the award "${x.a.title || x.a.altTitles[0]}"` })))
}

const missing = (books: Book[]): Problem[] => books.flatMap((b) => {
  const lacks = [
    ![b.title, ...b.altTitles].some((t) => t.trim()) && 'title',
    ![b.author, ...b.altAuthors].some((t) => t.trim()) && 'author',
    !b.language && 'language',
  ].filter(Boolean)
  return lacks.length ? [{ text: bookName(b), note: `No ${lacks.join(', no ')}`, bookId: b.id }] : []
})

function badLinks({ books, awards }: Data): Problem[] {
  const bad = (link = '') => !!link.trim() && !wellFormed(link)
  return [
    ...books.records.flatMap((b) => [
      ['Cover link', b.cover] as const,
      ...b.ebooks.map((e) => ['Ship link', e.link] as const),
      ...b.vias.flatMap((v) => (v.type === 'social' ? [['Rumour link', v.link] as const] : [])),
    ].filter(([, link]) => bad(link)).map(([what, link]) => ({ text: bookName(b), note: `${what}: ${link}`, bookId: b.id }))),
    ...awards.records.filter((a) => bad(a.link))
      .map((a) => ({ text: a.title || 'Untitled', note: `Award link: ${a.link}` })),
  ]
}

function intel({ books, awards }: Data) {
  const names = new Map(awards.records.map((a) => [a.id, a.title || a.altTitles[0] || 'Untitled']))
  const lost: Problem[] = []
  const undated: Problem[] = []
  for (const b of books.records) {
    for (const v of b.vias) {
      if (v.type !== 'award') continue
      const award = names.get(v.awardId)
      if (award === undefined) lost.push({ text: bookName(b), note: v.awardId ? 'Its award no longer exists' : 'No award chosen', bookId: b.id })
      if (!v.year.trim()) undated.push({ text: bookName(b), note: `No year${award ? `: ${award}` : ''}`, bookId: b.id })
    }
  }
  return { lost, undated }
}

/** The problems of the chosen checks, by kind. Kinds with none are left out. */
export function inspect(data: Data, checks: ReadonlySet<Check>): Finding[] {
  const books = data.books.records
  const found: Finding[] = []
  const add = (title: string, problems: Problem[]) => { if (problems.length) found.push({ title, problems }) }
  if (checks.has('twice')) {
    add('Books recorded twice', booksTwice(books))
    add('Ships listed twice in one book', shipsTwice(books))
    add('Awards recorded twice', awardsTwice(data))
  }
  if (checks.has('details')) add('Missing details', missing(books))
  if (checks.has('links')) add('Badly written links', badLinks(data))
  if (checks.has('intel')) {
    const { lost, undated } = intel(data)
    add('Intel without its award', lost)
    add('Award Intel without a year', undated)
  }
  return found
}
