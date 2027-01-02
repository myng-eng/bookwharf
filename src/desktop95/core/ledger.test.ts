import { describe, expect, it } from 'vitest'
import type { Data } from './data'
import { hunt, totals } from './ledger'
import { type AwardResult, type Book, type EbookStatus, newAward, newBook, newEbook } from './model'

const book = (title: string, result: AwardResult | null, status?: EbookStatus, noEbook = false): Book => ({
  ...newBook(), title, language: 'en', noEbook,
  vias: result === null ? [] : [{ id: title, type: 'award', awardId: 'a', year: '2001', subPrize: '', result }],
  ebooks: status ? [{ ...newEbook(newBook()), status }] : [],
})
const data = (books: Book[]): Data => ({
  books: { records: books, deleted: {} }, awards: { records: [{ ...newAward(), id: 'a', title: 'Prize' }], deleted: {} },
})

describe('hunt', () => {
  it('puts sighted ships first, then unchecked, then none, winners first in each', () => {
    const list = hunt(data([
      book('none', 'winner', undefined, true), book('unchecked', 'winner'), book('long', 'longlisted', 'published'),
      book('won', 'winner', 'published'), book('owned', 'winner', 'sailed'), book('no intel', null, 'published'),
    ]))
    expect(list.map((q) => q.book.title)).toEqual(['won', 'long', 'unchecked', 'none'])
    expect(list[0]).toMatchObject({ award: 'Prize', year: '2001', result: 'winner' })
  })
  it('shows a book once, with its best result', () => {
    const b = book('x', 'longlisted')
    b.vias.push({ id: '2', type: 'award', awardId: 'a', year: '1999', subPrize: '', result: 'winner' })
    expect(hunt(data([b]))).toMatchObject([{ result: 'winner', year: '1999' }])
  })
})

describe('totals', () => {
  it('counts by availability, language and award', () => {
    const [treasure, language, award] = totals(data([book('a', 'winner', 'sailed'), book('b', null)]))
    expect(treasure.rows.map((r) => r.count)).toEqual([1, 0, 0, 1])
    expect(language.rows).toEqual([{ name: 'English', count: 2 }])
    expect(award.rows).toEqual([{ name: 'Prize', count: 1 }])
  })
})
