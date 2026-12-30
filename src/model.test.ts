import { describe, expect, it } from 'vitest'
import {
  type Ebook, NO_FILTERS, availability, fold, isLatin, newAward, newBook, newEbook, nextLatinFlag, safeUrl, selectBooks,
  shownTitle, textLang,
} from './model'

const ebooks = (...statuses: Ebook['status'][]) => statuses.map((status) => ({ ...newEbook(newBook()), status }))

describe('availability', () => {
  it.each([
    ['unknown', [], false],
    ['landlocked', [], true],
    ['landlocked', ['unavailable', 'unavailable'], false],
    ['onshelf', ['unavailable', 'published'], false],
    ['onshelf', ['published'], true],
    ['sailed', ['published', 'sailed', 'unavailable'], false],
  ] as const)('%s for %j, noEbook %s', (want, statuses, noEbook) => {
    expect(availability({ ebooks: ebooks(...statuses), noEbook })).toBe(want)
  })
})

describe('Latin text', () => {
  it.each([
    ['Nỗi buồn chiến tranh', true], ['1984', true], ['Ça va?', true], ['', true], ['ﬁn', true],
    ['雪国', false], ['コンビニ人間', false], ['三体', false], ['채식주의자', false], ['Мы', false], ['三体 (Three Body)', false],
  ])('%s is %s', (text, want) => expect(isLatin(text)).toBe(want))
  it('handles decomposed Vietnamese', () => expect(isLatin('Nguyễn'.normalize('NFD'))).toBe(true))

  it('follows the text until changed by hand', () => {
    expect(nextLatinFlag('', true, '雪')).toBe(false)
    expect(nextLatinFlag('雪', true, '雪国')).toBe(true)
    expect(nextLatinFlag('', false, 'Snow')).toBe(true)
  })

  it('chooses what to show', () => {
    const b = { title: '雪国', titleLatin: false, altTitle: 'Snow Country', altTitleLatin: true }
    expect(shownTitle(b, 'original')).toEqual({ text: '雪国', noLatin: false })
    expect(shownTitle(b, 'latin')).toEqual({ text: 'Snow Country', noLatin: false })
    expect(shownTitle({ ...b, altTitle: '' }, 'latin')).toEqual({ text: '雪国', noLatin: true })
    expect(shownTitle({ ...b, title: 'Kokoro', titleLatin: true }, 'latin').text).toBe('Kokoro')
  })

  it('tags text with its language', () => {
    expect(textLang('雪国', 'ja')).toBe('ja')
    expect(textLang('三體', 'zh-Hant')).toBe('zh-Hant')
    expect(textLang('コンビニ人間', 'en')).toBe('ja')
    expect(textLang('Snow Country', 'ja')).toBeUndefined()
  })
})

it('folds accents', () => expect(fold('Nguyễn Đình')).toBe('nguyen dinh'))
it('only links to web addresses', () => {
  expect(safeUrl('javascript:alert(1)')).toBeUndefined()
  expect(safeUrl(' https://a.example ')).toBe('https://a.example')
})

describe('selectBooks', () => {
  const award = { ...newAward(), title: 'Booker Prize' }
  const a = {
    ...newBook(), title: 'Zebra', author: 'Nguyễn Du', language: 'vi', createdAt: '2025-01-01T00:00:00.000Z',
    vias: [
      { id: '1', type: 'award' as const, awardId: award.id, year: '2023', subPrize: '', result: 'winner' as const },
      { id: '2', type: 'award' as const, awardId: award.id, year: '2024', subPrize: '', result: 'longlisted' as const },
    ],
  }
  const b = { ...newBook(), title: '雪国', titleLatin: false, altTitle: 'Snow Country', language: 'ja', createdAt: '2025-02-01T00:00:00.000Z' }
  const run = (f: object, mode: 'latin' | 'original' = 'latin') =>
    selectBooks([a, b], [award], { ...NO_FILTERS, ...f }, mode).map((x) => x.title)

  it('searches', () => {
    expect(run({ query: 'nguyen' })).toEqual(['Zebra'])
    expect(run({ query: 'country snow' })).toEqual(['雪国'])
    expect(run({ query: 'booker' })).toEqual(['Zebra'])
  })
  it('requires one via to match all via filters', () => {
    expect(run({ year: '2023', result: 'winner' })).toEqual(['Zebra'])
    expect(run({ year: '2024', result: 'winner' })).toEqual([])
    expect(run({ via: 'social', year: '2024' })).toEqual([])
  })
  it('sorts', () => {
    expect(run({})).toEqual(['雪国', 'Zebra'])
    expect(run({ sort: 'title' })).toEqual(['雪国', 'Zebra'])
    expect(run({ sort: 'author' })).toEqual(['Zebra', '雪国'])
  })
})
