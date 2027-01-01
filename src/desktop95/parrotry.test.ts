import { describe, expect, it } from 'vitest'
import { shownTitle } from './model'
import { catalogEnglish, catalogLanguage, rowsOf, withRows } from './names'
import { recentTranslations, remember } from './parrotry'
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
