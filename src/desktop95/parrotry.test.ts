import { describe, expect, it } from 'vitest'
import { shownTitle } from './model'
import { type Row, bare, catalogEnglish, catalogLanguage, retype, rowsOf, withRows } from './names'
import { recentTranslations, remember } from './parrotry'
import { detect, mostly, translate } from './translate'
import type { Book, NameKind } from './model'

const book = (altTitles: string[], titleKinds: Record<string, NameKind>, machineTitles?: string[]) => ({
  title: '容疑者Xの献身', altTitles, titleKinds, machineTitles, author: '東野圭吾', altAuthors: [], language: 'ja',
}) as unknown as Book

describe('a machine translated name', () => {
  const b = book(['Devotion of X', 'Yogisha X no Kenshin'], { '容疑者Xの献身': 'original', 'Devotion of X': 'en', 'Yogisha X no Kenshin': 'roman' }, ['Devotion of X'])
  it('keeps its language and its mark through the rows', () => {
    expect(rowsOf(b, 'title')[1]).toMatchObject({ kind: 'en', machine: true })
    expect(withRows(b, 'title', rowsOf(b, 'title')).machineTitles).toEqual(['Devotion of X'])
  })
  it('is shown in the Latin view only when there is no other', () => {
    expect(shownTitle(b, 'latin').text).toBe('Yogisha X no Kenshin')
    expect(shownTitle(book(['Devotion of X'], {}, ['Devotion of X']), 'latin').text).toBe('Devotion of X')
  })
  it('does not lead when there is no original', () => {
    const rows = [{ text: 'Devotion of X', kind: 'en' as const, shown: true, machine: true }, { text: 'Yogisha', kind: 'roman' as const, shown: false }]
    expect(withRows(b, 'title', rows).title).toBe('Yogisha')
  })
  it('loses the mark when the same words are entered by hand', () => {
    const again = [...rowsOf(b, 'title'), { text: 'Devotion of X', kind: 'en' as const, shown: false }]
    expect(withRows(b, 'title', again).machineTitles).toBeUndefined()
  })
  it('is not taken as the catalog\'s English, and an official name added beside it is', () => {
    expect(catalogEnglish([b], '容疑者Xの献身')).toBeUndefined()
    const both = book(['Devotion of X', 'The Devotion of Suspect X'], { 'Devotion of X': 'en', 'The Devotion of Suspect X': 'en' }, ['Devotion of X'])
    expect(catalogEnglish([both], '容疑者Xの献身')).toBe('The Devotion of Suspect X')
  })
})

describe('recent translations', () => {
  it('keeps the last five, newest first, each once', () => {
    for (const t of ['a', 'b', 'c', 'd', 'e', 'f', 'c', '  ']) remember(t, 'en')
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

describe('the machine mark on a row', () => {
  const row = (text: string, kind: NameKind): Row => ({ text, kind, shown: false })
  const pasted = retype(row('告白', 'original'), 'Confessions', 'en')
  it('comes with a translation that replaces a row, beside its language', () => {
    expect(pasted).toMatchObject({ kind: 'en', machine: true })
    expect(retype(row('', ''), 'Lời thú tội', 'vi')).toMatchObject({ kind: 'vi', machine: true })
    expect(retype(row('Dune', 'en'), 'Dune and more', null).machine).toBe(false)
  })
  it('stays through edits, and goes with undo or a fresh start', () => {
    expect(retype(pasted, 'Confession', null).machine).toBe(true)
    expect(retype(pasted, '告白', 'history')).toMatchObject({ kind: 'original', machine: false })
    expect(retype(retype(pasted, '告白', 'history'), 'Confessions', 'history')).toMatchObject({ kind: 'en', machine: true })
    expect(retype(pasted, '', null)).toMatchObject({ kind: 'original', machine: false })
    expect(retype(pasted, 'K', null).machine).toBe(false)
  })
  it('comes back with each earlier translation, through any number of pastes', () => {
    const second = retype(pasted, 'The Confession', 'en')
    const third = retype(second, 'A Confession', 'en')
    const back = retype(third, 'The Confession', 'history')
    expect(back).toMatchObject({ kind: 'en', machine: true })
    expect(retype(back, 'Confessions', 'history')).toMatchObject({ kind: 'en', machine: true })
    expect(retype(retype(back, 'Confessions', 'history'), '告白', 'history')).toMatchObject({ kind: 'original', machine: false })
  })
  it('comes back on undo to a saved machine name', () => {
    const saved: Row = { ...row('Saved', 'en'), machine: true }
    expect(retype(retype(saved, 'Another', 'en'), 'Saved', 'history').machine).toBe(true)
    expect(retype(retype(saved, 'Another', 'catalog'), 'Saved', 'history').machine).toBe(true)
    expect(retype(retype(saved, '', null), 'Saved', 'history').machine).toBe(true)
  })
  it('keeps a language picked by hand through another paste and undo', () => {
    const picked = { ...pasted, kind: 'vi' as const }
    expect(retype(retype(picked, 'Other', 'en'), 'Confessions', 'history')).toMatchObject({ kind: 'vi', machine: true })
    expect(retype(picked, '告白', 'history')).toMatchObject({ kind: 'original', machine: false })
  })
  it('is not given back to words typed again', () => {
    // Backspaced away letter by letter, then another title that starts the same way.
    let r = pasted
    for (let n = 'Confessions'.length - 1; n >= 0; n--) r = retype(r, 'Confessions'.slice(0, n), null)
    for (let n = 1; n <= 'Confession of a Teacher'.length; n++) r = retype(r, 'Confession of a Teacher'.slice(0, n), null)
    expect(r).toMatchObject({ kind: 'original', machine: false })
    expect(retype(retype(pasted, '', null), 'Confessions', null).machine).toBe(false)
  })
  it('gives way to the catalog\'s English', () => {
    expect(retype(pasted, 'Confessions of a Teacher', 'catalog')).toMatchObject({ kind: 'en', machine: false })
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
