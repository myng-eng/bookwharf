import { type Picks, defaultPicks, merge, readFound, toBook } from './amazon'
import { describe, expect, it } from 'vitest'
import {
  type Ebook, NO_AWARD_FILTERS, NO_FILTERS, availability, awardGroups, groupBooks, initial, otherNames, bulkBooks, fold, isLatin, newAward, newBook, newEbook, newVia, repeatedTitles, safeUrl, selectAwards, selectBooks,
  shownTitle, textLang, tidyNames,
  LANGUAGES, languageFlag, sameTitle, coverUrl,
} from './model'

const ebooks = (...statuses: Ebook['status'][]) => statuses.map((status) => ({ ...newEbook(newBook()), status }))

describe('availability', () => {
  it.each([
    ['uncharted', [], false],
    ['landlocked', [], true],
    ['landlocked', ['unavailable', 'unavailable'], false],
    ['inharbor', ['unavailable', 'published'], false],
    ['inharbor', ['published'], true],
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

  it('chooses what to show', () => {
    const b = { title: '雪国', altTitles: ['설국', 'Snow Country', 'Yukiguni'] }
    expect(shownTitle(b, 'original')).toEqual({ text: '雪国', noLatin: false })
    expect(shownTitle(b, 'latin')).toEqual({ text: 'Snow Country', noLatin: false })
    expect(shownTitle({ ...b, altTitles: ['', '설국'] }, 'latin')).toEqual({ text: '雪国', noLatin: true })
    expect(shownTitle({ ...b, title: 'Kokoro' }, 'latin').text).toBe('Kokoro')
    expect(shownTitle({ title: '', altTitles: ['설국', 'Snow Country'] }, 'latin').text).toBe('Snow Country')
  })

  it('drops blank alternatives, in ebooks too', () => {
    const b = { ...newBook(), altTitles: [' Snow ', ''], altAuthors: [' '] }
    const tidy = tidyNames({ ...b, ebooks: [newEbook(b)] })
    expect([tidy.altTitles, tidy.altAuthors, tidy.ebooks[0].altTitles]).toEqual([['Snow'], [], ['Snow']])
    expect(tidyNames(newAward())).not.toHaveProperty('altAuthors')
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
  const b = { ...newBook(), title: '雪国', altTitles: ['Snow Country', 'Yukiguni'], language: 'ja', createdAt: '2025-02-01T00:00:00.000Z' }
  const run = (f: object, mode: 'latin' | 'original' = 'latin') =>
    selectBooks([a, b], [award], { ...NO_FILTERS, ...f }, mode).map((x) => x.title)

  it('searches', () => {
    expect(run({ query: 'nguyen' })).toEqual(['Zebra'])
    expect(run({ query: 'country snow' })).toEqual(['雪国'])
    expect(run({ query: 'booker' })).toEqual(['Zebra'])
    expect(run({ query: 'yuki' })).toEqual(['雪国'])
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

describe('selectAwards', () => {
  const booker = { ...newAward(), title: 'Booker Prize', language: 'en', createdAt: '2025-01-01T00:00:00.000Z' }
  const naoki = {
    ...newAward(), title: '直木三十五賞', altTitles: ['Naoki Prize'], language: 'ja', subPrizes: ['Fiction'], createdAt: '2025-02-01T00:00:00.000Z',
  }
  const won = (awardId: string, year: string) => ({ ...newBook(), vias: [{ id: year, type: 'award' as const, awardId, year, subPrize: '', result: 'winner' as const }] })
  const books = [won(naoki.id, '2021'), won(naoki.id, '2022'), won(booker.id, '2024')]
  const run = (f: object) => selectAwards([booker, naoki], books, { ...NO_AWARD_FILTERS, ...f }, 'latin').map((a) => a.altTitles[0] ?? a.title)

  it('searches titles and sub prizes', () => {
    expect(run({ query: 'naoki' })).toEqual(['Naoki Prize'])
    expect(run({ query: 'fiction' })).toEqual(['Naoki Prize'])
    expect(run({ query: 'poetry' })).toEqual([])
  })
  it('filters by language and by the year of a logged book', () => {
    expect(run({ language: 'en' })).toEqual(['Booker Prize'])
    expect(run({ year: '2021' })).toEqual(['Naoki Prize'])
  })
  it('sorts', () => {
    expect(run({})).toEqual(['Booker Prize', 'Naoki Prize'])
    expect(run({ sort: 'books' })).toEqual(['Naoki Prize', 'Booker Prize'])
    expect(run({ sort: 'added' })).toEqual(['Naoki Prize', 'Booker Prize'])
  })
})

describe('bulk add', () => {
  it('makes one book per title, with its own copy of the vias', () => {
    const via = newVia('social')
    const books = bulkBooks(' One, two \n\n  \nThree\n', 'ja', [via], 1000)
    expect(books.map((b) => [b.title, b.language, b.author])).toEqual([['One, two', 'ja', ''], ['Three', 'ja', '']])
    expect(new Set([via.id, ...books.map((b) => b.vias[0].id)]).size).toBe(3)
    expect(selectBooks(books, [], NO_FILTERS, 'original').map((b) => b.title)).toEqual(['One, two', 'Three'])
  })

  it('names repeated titles, keeping accents apart', () => {
    const have = [{ ...newBook(), title: 'Ma', altTitles: ['Snow Country'] }]
    expect(repeatedTitles('má\nsnow  country\nNew\nnew', have)).toEqual(['snow  country', 'new'])
  })
})

describe('list sections', () => {
  it('filters by availability and reverses the order, keeping unnamed books last', () => {
    const at = (title: string, createdAt: string, status?: Ebook['status']) => ({
      ...newBook(), title, createdAt, ebooks: status ? [{ ...newEbook(newBook()), status }] : [],
    })
    const books = [at('b', '1'), at('', '2'), at('a', '3', 'sailed')]
    const titles = (f: Partial<typeof NO_FILTERS>) => selectBooks(books, [], { ...NO_FILTERS, ...f }, 'original').map((x) => x.title)
    expect(titles({ status: 'sailed' })).toEqual(['a'])
    expect(titles({ sort: 'title' })).toEqual(['a', 'b', ''])
    expect(titles({ sort: 'title', reverse: true })).toEqual(['b', 'a', ''])
    expect(titles({ reverse: true })).toEqual(['b', '', 'a'])
  })

  it('groups by availability, or by the latest award year with the rest last', () => {
    const won = (title: string, ...years: string[]) => ({
      ...newBook(), title, vias: years.map((year) => ({ ...newVia('award'), year }) as ReturnType<typeof newVia>),
    })
    const books = [won('none'), won('old', '1990'), won('both', '1985', '2001')]
    expect(groupBooks(books, 'year', 'original').map((g) => [g.name, g.books.map((b) => b.title)]))
      .toEqual([['2001', ['both']], ['1990', ['old']], ['No award year', ['none']]])
    expect(groupBooks(books, 'status', 'original').map((g) => [g.name, g.books.length])).toEqual([['Uncharted', 3]])
  })

  it('files a name under its first letter without accents', () => {
    expect(['Ōoka', 'đi', '1Q84', '雪国', ''].map(initial)).toEqual(['O', 'D', '#', '#', '#'])
  })
  it('puts awards with books first', () => {
    const idle = newAward()
    const used = newAward()
    const book = { ...newBook(), vias: [{ ...newVia('award'), awardId: used.id } as ReturnType<typeof newVia>] }
    expect(awardGroups([idle, used], [book]).flatMap((g) => g.awards)).toEqual([used, idle])
  })
  it('lists the other names once', () => {
    expect(otherNames('雪国', ['Snow Country', '', 'Snow Country'], 'Snow Country')).toEqual(['雪国'])
  })
})

describe('language flags', () => {
  it('has a flag for every language except "other"', () => {
    expect(Object.keys(LANGUAGES).filter((code) => !languageFlag(code))).toEqual(['other'])
  })

  it('names the country whose flag stands for the language', () => {
    expect(languageFlag('ja')).toBe('jp')
    expect(languageFlag('en')).toBe('gb')
    expect(languageFlag('xx')).toBeUndefined()
  })
})

describe('flag images', () => {
  it('bundles one for every flag country', () => {
    const images = import.meta.glob('../../../node_modules/flag-icons/flags/4x3/*.svg')
    const missing = Object.keys(LANGUAGES).map(languageFlag).filter((c) => c && !images[`../../../node_modules/flag-icons/flags/4x3/${c}.svg`])
    expect(missing).toEqual([])
  })
})

it('finds other books sharing a title or alt title', () => {
  const have = { ...newBook(), title: '雪国', altTitles: ['Snow  Country'] }
  expect(sameTitle({ ...newBook(), title: ' snow country ' }, [have])).toEqual([have])
  expect(sameTitle({ ...newBook(), title: 'Snow' }, [have])).toEqual([])
  expect(sameTitle(newBook(), [newBook()])).toEqual([])
  expect(sameTitle(have, [have])).toEqual([])
})

describe('covers', () => {
  const withLink = (link: string, cover?: string) => ({ ...newBook(), cover, ebooks: [{ ...newEbook(newBook()), link }] })
  const image = (code: string) => `https://images-na.ssl-images-amazon.com/images/P/${code}.01._SCLZZZZZZZ_.jpg`

  it('reads the product code from Amazon ebook links', () => {
    expect(coverUrl(withLink('https://www.amazon.co.jp/dp/B0B5WS5XRW?ref=x'))).toBe(image('B0B5WS5XRW'))
    expect(coverUrl(withLink('https://www.amazon.co.jp/o/ASIN/4065338557/name-22'))).toBe(image('4065338557'))
    expect(coverUrl(withLink('https://www.amazon.com/Some-Title/dp/b000fc0pda/'))).toBe(image('B000FC0PDA'))
  })
  it('gives nothing for short links and other sites', () => {
    expect(coverUrl(withLink('https://amzn.asia/d/03afh8Ox'))).toBeUndefined()
    expect(coverUrl(withLink('https://example.com/dp/B0B5WS5XRW'))).toBeUndefined()
  })
  it('prefers the cover link, unless it holds no image', () => {
    const image1 = 'https://m.media-amazon.com/images/I/81VBwJ7BJeL._SY342_.jpg'
    expect(coverUrl(withLink('https://www.amazon.co.jp/dp/B0B5WS5XRW', image1))).toBe(image1)
    expect(coverUrl(withLink('https://www.amazon.co.jp/dp/B0B5WS5XRW', 'https://a.co/d/abc'))).toBe(image('B0B5WS5XRW'))
    expect(coverUrl(withLink('https://www.amazon.co.jp/dp/B0B5WS5XRW', 'https://www.amazon.co.jp/'))).toBe(image('B0B5WS5XRW'))
  })
})

describe('adding from Amazon', () => {
  const page = (part: object) => readFound(encodeURIComponent(JSON.stringify({
    title: 'スワン (角川文庫)', authors: ['呉 勝浩'], format: 'Kindle', language: 'Japanese', store: 'www.amazon.co.jp',
    url: 'https://www.amazon.co.jp/dp/B0B5WS5XRW', description: 'x', ...part,
  })))!

  it('fills a book, with an ebook only from a Kindle page', () => {
    expect(toBook(page({}))).toMatchObject({ title: 'スワン', author: '呉 勝浩', language: 'ja', description: 'x' })
    expect(toBook(page({})).ebooks[0].link).toBe('https://www.amazon.co.jp/dp/B0B5WS5XRW')
    expect(toBook(page({ format: 'Print' }))).toMatchObject({ ebooks: [], cover: 'https://www.amazon.co.jp/dp/B0B5WS5XRW' })
  })
  it('keeps the volume in a title', () => {
    expect(toBook(page({ title: '白鯨 (上) (岩波文庫)' })).title).toBe('白鯨 (上)')
  })
  it('ignores a link that does not hold a book', () => {
    expect(readFound('nonsense')).toBeNull()
    expect(readFound(encodeURIComponent('{"title":1}'))).toBeNull()
  })
  const add = (target: ReturnType<typeof newBook>, from = toBook(page({})), part: Partial<Picks> = {}) =>
    merge(target, from, { ...defaultPicks(target, from), ...part })
  const bulk = () => ({ ...newBook(), title: 'スワン' })

  it('keeps the book’s own values and fills what is empty', () => {
    expect(add(bulk())).toMatchObject({ author: '呉 勝浩', language: 'ja', description: 'x' })
    expect(add({ ...bulk(), author: 'kept', language: 'en', noEbook: true })).toMatchObject({ author: 'kept', language: 'en', noEbook: false, altAuthors: [] })
  })
  it('keeps the value not picked as an alternative when asked', () => {
    const mine = { ...bulk(), author: 'Katsuhiro Go' }
    expect(add(mine, undefined, { author: 'theirs', altAuthor: true })).toMatchObject({ author: '呉 勝浩', altAuthors: ['Katsuhiro Go'] })
    expect(add(mine, undefined, { altAuthor: true })).toMatchObject({ author: 'Katsuhiro Go', altAuthors: ['呉 勝浩'] })
    expect(add(mine, undefined, { author: 'theirs' }).altAuthors).toEqual([])
  })
  it('adds the ebook once, with the status picked, or not at all', () => {
    const once = add(bulk(), undefined, { status: 'sailed' })
    expect(once.ebooks).toMatchObject([{ status: 'sailed' }])
    expect(add(once).ebooks).toHaveLength(1)
    expect(add(bulk(), undefined, { ebook: false }).ebooks).toEqual([])
  })
  it('keeps the cover the book shows unless Amazon’s is picked', () => {
    const print = toBook(page({ format: 'Print' }))
    const mine = toBook(page({ url: 'https://www.amazon.co.jp/dp/B000000000' }))
    expect(add(bulk(), print).cover).toBe(print.cover)
    expect(add(mine, print).cover).toBeUndefined()
    expect(add(mine, print, { cover: 'theirs' }).cover).toBe(print.cover)
  })
})
