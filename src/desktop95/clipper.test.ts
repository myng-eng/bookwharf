import { describe, expect, it } from 'vitest'
import { type AwardFacts, type Page, type Table, build, plan, readName, readRows, reverse, setupFor, standing } from './clipper'
import { type Data, emptyData } from './data'
import { type Book, newBook } from './model'

const table = (subPrize: string, rows: string[][]): Table => ({ name: subPrize, subPrize, year: '', result: 'winner', header: ['Year', 'Winner', 'Winning work'], rows })
const novels = table('Best Novel', [
  ['1948', '横溝正史', 'Honjin Satsujin Jiken (本陣殺人事件)'],
  ['1949', '坂口安吾', '不連続殺人事件'],
  ['1950', 'No award', 'No award'],
])
const page: Page = { name: 'Mystery Award', native: '推理賞', description: '', link: 'https://en.wikipedia.org/wiki/X', language: 'ja', tables: [novels] }
const facts: AwardFacts = { id: 'award-1', title: 'Mystery Award', native: '推理賞', language: 'ja', description: '', link: page.link }
const setups = (p: Page) => p.tables.map((t) => setupFor(t, p.language))
const book = (title: string, author: string): Book => ({ ...newBook(), title, author })
const withBooks = (...records: Book[]): Data => ({ ...emptyData(), books: { records, deleted: {} } })

describe('reading rows', () => {
  it('separates a native title from its romanized form, whichever comes first', () => {
    expect(readName('Honjin (本陣)')).toEqual({ name: '本陣', romanized: 'Honjin' })
    expect(readName('本陣 (Honjin)')).toEqual({ name: '本陣', romanized: 'Honjin' })
    expect(readName('Dune')).toEqual({ name: 'Dune', romanized: '' })
  })
  it('counts a year with no award instead of making a book of it', () => {
    const { entries, noAward } = readRows(novels, setupFor(novels, 'ja'))
    expect(noAward).toBe(1)
    expect(entries.map((e) => [e.year, e.title, e.author, e.subPrize, e.result])).toEqual([
      ['1948', '本陣殺人事件', '横溝正史', 'Best Novel', 'winner'],
      ['1949', '不連続殺人事件', '坂口安吾', 'Best Novel', 'winner'],
    ])
  })
  it('asks about a missing author, a split cell and a shared title', () => {
    const t = table('S', [['1', '', 'A'], ['2', 'B', 'One (x), Two (y)'], ['3', 'C', 'Dune']])
    const why = readRows(t, setupFor(t, '')).entries.map((e) => {
      const at = standing(e, [book('Dune', 'Herbert')])
      return at.kind === 'check' ? at.why : at.kind
    })
    expect(why).toEqual(['No author', 'Split from one cell', 'Split from one cell', 'Same title as yours'])
  })
  it('knows your own book by its title and author', () => {
    const mine = book('Dune', 'Frank Herbert')
    const t = table('S', [['1965', 'Frank Herbert', 'Dune']])
    expect(standing(readRows(t, setupFor(t, '')).entries[0], [mine])).toEqual({ kind: 'yours', id: mine.id })
  })
})

describe('unpacking a list', () => {
  const mine = book('本陣殺人事件', '横溝正史')
  const data = withBooks(mine)
  const shipment = build(page, setups(page), 'award', facts, data.books.records)
  const done = plan(shipment, data)

  it('makes a new award, new books, and only adds an entry to yours', () => {
    expect(done.award).toMatchObject({ created: true, record: { id: 'award-1', title: 'Mystery Award', altTitles: ['推理賞'], subPrizes: ['Best Novel'] } })
    expect(done.created.map((b) => b.title)).toEqual(['不連続殺人事件'])
    expect(done.changed[0].book).toEqual({ ...mine, vias: [expect.objectContaining({ type: 'award', awardId: 'award-1', year: '1948', subPrize: 'Best Novel' })] })
    expect(done.tables).toEqual([{ listed: 3, fresh: 1, yours: 1, out: 1 }])
  })
  it('adds nothing the second time', () => {
    const after: Data = {
      books: { records: [done.changed[0].book, ...done.created], deleted: {} },
      awards: { records: [done.award!.record], deleted: {} },
    }
    const again = plan(shipment, after)
    expect([again.created, again.changed, again.award]).toEqual([[], [], undefined])
  })
  it('makes one book of a work listed in two tables', () => {
    const two = { ...page, tables: [novels, table('Best Debut', [['1949', '坂口安吾', '不連続殺人事件']])] }
    const p = plan(build(two, setups(two), 'award', facts, []), emptyData())
    expect(p.created.map((b) => b.vias.length)).toEqual([1, 2])
  })
  it('keeps apart two originals that are romanized alike', () => {
    const t = table('S', [['1', 'A', 'Hana (花)'], ['2', 'A', 'Hana (鼻)']])
    const p = { ...page, tables: [t] }
    expect(plan(build(p, setups(p), 'award', facts, []), emptyData()).created.length).toBe(2)
  })
  it('records a shared list as its own kind of Found via, with no award', () => {
    const p = plan(build(page, setups(page), 'personal', facts, []), emptyData())
    expect(p.award).toBeUndefined()
    expect(p.created[0].vias[0]).toMatchObject({ type: 'personal', note: 'Mystery Award' })
  })
  it('takes back only what has not been edited since', () => {
    const at = '2026-01-01T00:00:00.000Z'
    const added = { ...done.created[0], updatedAt: at }
    const edited = { ...done.changed[0].book, updatedAt: '2026-02-02T00:00:00.000Z' }
    const after: Data = { books: { records: [added, edited], deleted: {} }, awards: { records: [{ ...done.award!.record, updatedAt: at }], deleted: {} } }
    const undo = reverse({
      name: 'x', created: [{ id: added.id, at }], changed: [{ id: edited.id, vias: done.changed[0].vias, at }],
      award: { id: 'award-1', created: true, subPrizes: ['Best Novel'], at },
    }, after)
    // The award stays too, because the edited book still names it.
    expect(undo).toEqual({ remove: [added.id], books: [], kept: 2 })
  })
})
