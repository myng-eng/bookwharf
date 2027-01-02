// Ship's Ledger: the award books still to be had, and the catalog in numbers.
import type { Data } from './data'
import { AVAILABILITY, type Availability, type Book, RESULTS, availability, booksOf, languageName } from './model'

/** What can be had now comes first, what has no ship last. */
const HUNT: Availability[] = ['inharbor', 'uncharted', 'landlocked']
const RANK = ['winner', 'shortlisted', 'longlisted', '']

export interface Quarry {
  book: Book
  status: Availability
  award: string
  year: string
  result: string
}

/** One line for each book with award Intel and no copy, showing its best result, the latest of those. */
export function hunt({ books, awards }: Data): Quarry[] {
  const names = new Map(awards.records.map((a) => [a.id, a.title || a.altTitles[0] || '']))
  return books.records.flatMap((book) => {
    const status = availability(book)
    const [best] = book.vias.flatMap((v) => (v.type === 'award' ? [v] : []))
      .sort((a, b) => RANK.indexOf(a.result) - RANK.indexOf(b.result) || b.year.localeCompare(a.year))
    if (status === 'sailed' || !best) return []
    return [{ book, status, award: names.get(best.awardId) ?? '', year: best.year, result: best.result }]
  }).sort((a, b) => HUNT.indexOf(a.status) - HUNT.indexOf(b.status) || RANK.indexOf(a.result) - RANK.indexOf(b.result) ||
    b.year.localeCompare(a.year) || a.book.title.localeCompare(b.book.title))
}

export const statusLabel = (status: Availability) => AVAILABILITY.find((a) => a.key === status)!.label
export const resultLabel = (result: string) => RESULTS[result as keyof typeof RESULTS] ?? 'Not set'

export interface Total { name: string; count: number }
/** Most first, then by name. */
const ranked = (totals: Total[]) => totals.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))

export function totals({ books, awards }: Data): { title: string; rows: Total[] }[] {
  const all = books.records
  const languages = new Map<string, number>()
  for (const b of all) {
    const name = b.language ? languageName(b.language) : 'Not set'
    languages.set(name, (languages.get(name) ?? 0) + 1)
  }
  return [
    { title: 'Treasure', rows: AVAILABILITY.map((a) => ({ name: a.label, count: all.filter((b) => availability(b) === a.key).length })) },
    { title: 'Language', rows: ranked([...languages].map(([name, count]) => ({ name, count }))) },
    { title: 'Award', rows: ranked(awards.records.map((a) => ({ name: a.title || a.altTitles[0] || 'Untitled', count: booksOf(all, a.id).length }))) },
  ]
}
