import { describe, expect, it } from 'vitest'
import type { Data } from './data'
import { CHECKS, type Check, inspect } from './inspect'
import { type Award, type Book, type Ebook, newAward, newBook, newEbook, newVia } from './model'

let n = 0
const book = (title: string, author = 'Ann Writer', more: Partial<Book> = {}): Book =>
  ({ ...newBook(), title, author, language: 'en', createdAt: `2000-01-01T00:00:${String(n++ % 60).padStart(2, '0')}Z`, ...more })
const ship = (title: string, link = '', more: Partial<Ebook> = {}): Ebook => ({ ...newEbook(book(title)), link, ...more })
const award = (title: string, id = title): Award => ({ ...newAward(), id, title })
const data = (books: Book[], awards: Award[] = []): Data => ({ books: { records: books, deleted: {} }, awards: { records: awards, deleted: {} } })
const run = (d: Data, checks = Object.keys(CHECKS) as Check[]) =>
  Object.fromEntries(inspect(d, new Set(checks)).map((f) => [f.title, f.problems.map((p) => p.note)]))
const twice = (books: Book[]) => run(data(books))['Books recorded twice']?.length ?? 0

describe('books recorded twice', () => {
  it('matches folded titles, alternatives included, when the authors agree or one is missing', () => {
    expect(twice([book('The Café!'), book('the cafe')])).toBe(1)
    expect(twice([book('Lamp', 'Writer Ann'), book('Other', 'Ann Writer', { altTitles: ['lamp'] })])).toBe(1)
    expect(twice([book('Lamp', ''), book('Lamp', 'Bo Pen')])).toBe(1)
  })
  it('lets a shared title pass when the authors differ', () => {
    expect(twice([book('Home', 'Ann Writer'), book('Home', 'Bo Pen')])).toBe(0)
  })
  it('matches one Amazon product', () => {
    const at = (t: string) => ship(t, 'https://www.amazon.com/dp/B000000001')
    expect(twice([book('One', 'A', { ebooks: [at('One')] }), book('Two', 'B', { ebooks: [at('Two')] })])).toBe(1)
  })
  it('finds a translation entered as its own book, whichever was first', () => {
    const original = () => book('Den', 'Ann Writer', { ebooks: [ship('The Den')] })
    expect(twice([original(), book('The Den')])).toBe(1)
    expect(twice([book('The Den'), original()])).toBe(1)
    expect(twice([original(), book('The Den', 'Bo Pen')])).toBe(0)
  })
})

describe('other checks', () => {
  it('finds the same ship twice but not two linked editions', () => {
    const ships = (...ebooks: Ebook[]) => run(data([book('Den', 'A', { ebooks })]))['Ships listed twice in one book']?.length ?? 0
    expect(ships(ship('Den'), ship('Den'))).toBe(1)
    expect(ships(ship('Den', 'https://a.example/1'), ship('Other', 'https://a.example/1'))).toBe(1)
    expect(ships(ship('Den', 'https://a.example/1'), ship('Den', 'https://a.example/2'))).toBe(0)
    expect(ships(ship('Den'), ship('Den', '', { language: 'ja' }))).toBe(0)
  })
  it('names what is missing', () => {
    expect(run(data([book('', '', { language: '' })]))['Missing details']).toEqual(['No title, no author, no language'])
  })
  it('flags links that are not web addresses, and accepts a ship without one', () => {
    const books = [book('Den', 'A', { cover: 'www.example.com/x.jpg', ebooks: [ship('Den')] })]
    expect(run(data(books))['Badly written links']).toEqual(['Cover link: www.example.com/x.jpg'])
  })
  it('checks award Intel and repeated awards', () => {
    const via = (awardId: string, year: string) => ({ ...newVia('award'), awardId, year }) as Book['vias'][number]
    const found = run(data([book('Den', 'A', { vias: [via('gone', '2001'), via('Prize', '')] })], [award('Prize'), award('prize', 'p2')]))
    expect(found['Intel without its award']).toEqual(['Its award no longer exists'])
    expect(found['Award Intel without a year']).toEqual(['No year: Prize'])
    expect(found['Awards recorded twice']).toHaveLength(1)
  })
  it('runs only what is chosen', () => {
    expect(run(data([book('', '')]), ['links'])).toEqual({})
  })
})
