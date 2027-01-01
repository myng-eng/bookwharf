import { describe, expect, it } from 'vitest'
import { shownTitle } from './model'
import { type Row, bare, catalogEnglish, catalogLanguage, retype, rowsOf, withRows } from './names'
import { recentTranslations, remember } from './parrotry'
import { detect, mostly, translate } from './translate'
import type { Book, NameKind } from './model'

const book = (altTitles: string[], titleKinds: Record<string, NameKind>) => ({
  title: '容疑者Xの献身', altTitles, titleKinds, author: '東野圭吾', altAuthors: [], language: 'ja',
}) as unknown as Book

describe('a machine translated name', () => {
  const b = book(['Devotion of X', 'Yogisha X no Kenshin'], { '容疑者Xの献身': 'original', 'Devotion of X': 'ml', 'Yogisha X no Kenshin': 'roman' })
  it('is shown in the Latin view only when there is no other', () => {
    expect(shownTitle(b, 'latin').text).toBe('Yogisha X no Kenshin')
    expect(shownTitle(book(['Devotion of X'], { 'Devotion of X': 'ml' }), 'latin').text).toBe('Devotion of X')
  })
  it('does not lead when there is no original', () => {
    const rows = rowsOf(b, 'title').map((r) => ({ ...r, kind: r.kind === 'original' ? '' as const : r.kind })).reverse()
    expect(withRows(b, 'title', [...rows].sort((x) => (x.kind === 'ml' ? -1 : 1))).title).not.toBe('Devotion of X')
  })
  it('is not taken as the catalog\'s English', () => {
    expect(catalogEnglish([b], '容疑者Xの献身')).toBeUndefined()
    expect(catalogEnglish([book(['The Devotion of Suspect X'], { 'The Devotion of Suspect X': 'en' })], '容疑者Xの献身')).toBe('The Devotion of Suspect X')
  })
})

describe('recent translations', () => {
  it('keeps the last five, newest first, each once', () => {
    for (const t of ['a', 'b', 'c', 'd', 'e', 'f', 'c', '  ']) remember(t, true)
    expect(recentTranslations().map((r) => r.text)).toEqual(['c', 'f', 'e', 'd', 'b'])
  })
})

describe('the language of a name in the catalog', () => {
  const french = { title: 'L’Étranger', altTitles: [], author: 'Albert Camus', altAuthors: [], language: 'fr' } as unknown as Book
  it('is the book\'s, for its title and for an author in another script', () => {
    expect(catalogLanguage([french], 'L’Étranger')).toBe('fr')
    expect(catalogLanguage([book([], {})], '東野圭吾')).toBe('ja')
  })
  it('is not guessed for a Latin author, or a Latin title of a book in another script', () => {
    expect(catalogLanguage([french], 'Albert Camus')).toBeUndefined()
    expect(catalogLanguage([{ ...book([], {}), title: 'Devotion of X' }], 'Devotion of X')).toBeUndefined()
  })
})

describe('the ML label on a row', () => {
  const row = (text: string, kind: NameKind): Row => ({ text, kind, shown: false })
  const pasted = retype(row('告白', 'original'), 'Confessions', 'ml')
  it('marks a translation that replaces a row, whatever the row was', () => {
    expect(pasted.kind).toBe('ml')
    expect(retype(row('Dune', 'en'), 'Dune and more', null).kind).toBe('en')
  })
  it('stays through edits, and goes with undo or a fresh start', () => {
    expect(retype(pasted, 'Confession', null).kind).toBe('ml')
    expect(retype(pasted, '告白', null).kind).toBe('original')
    expect(retype(retype(pasted, '告白', null), 'Confessions', null).kind).toBe('ml')
    expect(retype(pasted, '', null).kind).toBe('original')
    expect(retype(pasted, 'K', null).kind).toBe('original')
  })
  it('gives way to the catalog\'s English', () => {
    expect(retype(pasted, 'Confessions of a Teacher', 'catalog').kind).toBe('en')
  })
})

describe('a name as the screen writes it', () => {
  const b = { title: 'Re:ゼロ', altTitles: ['Re:Zero'], titleKinds: { 'Re:Zero': 'en' }, author: '', altAuthors: [], language: 'ja' } as unknown as Book
  it('is found in the catalog without the marks a disk refuses', () => {
    expect(catalogEnglish([b], 'Re ゼロ')).toBe('Re:Zero')
    expect(catalogLanguage([b], 'Re ゼロ')).toBe('ja')
    expect(bare('Re ゼロ.tre ●')).toBe('Re ゼロ')
  })
})

describe('translating unasked', () => {
  it('is not led by a few words quoted in another language', async () => {
    expect(mostly('zh-Hans', 'Original title: 告白, read it')).toBe(false)
    expect(mostly('vi', 'A novel by Nguyễn Du')).toBe(false)
    expect(mostly('vi', 'Cho tôi xin một vé đi tuổi thơ')).toBe(true)
    expect(await detect('Original title: 告白, read it', true)).toBe('')
    expect(await detect('Original title: 告白, read it')).toBe('zh-Hans')
    expect(await detect('容疑者Xの献身', true)).toBe('ja')
  })
  it('makes one translator for each pair', async () => {
    let made = 0
    Object.assign(globalThis, { Translator: { create: async () => (made++, { translate: async (t: string) => t + '!' }) } })
    await translate('ja', 'en', 'a')
    await translate('ja', 'en', 'b')
    delete (globalThis as { Translator?: unknown }).Translator
    expect(made).toBe(1)
  })
})
