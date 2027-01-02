import { describe, expect, it } from 'vitest'
import { newBook, newEbook } from './model'
import { rowsOf } from './names'
import { NOTHING, type Unpackable, isEmpty, suggest, unpack, without } from './packages'
import { finished } from './work'

const link = 'https://www.amazon.co.jp/dp/B000000000'
const arrived = () => {
  const book = { ...newBook(), title: 'キッチン', author: '吉本ばなな', language: 'ja', description: '説明' }
  return { ...book, ebooks: [{ ...newEbook(book), link }] }
}
const draftOf = (book: ReturnType<typeof newBook>): Unpackable => ({ book, titles: rowsOf(book, 'title'), authors: rowsOf(book, 'author') })

describe('packages', () => {
  it('fills a new book and marks everything', () => {
    const d = unpack(draftOf(newBook()), arrived())
    expect(d.titles).toMatchObject([{ text: 'キッチン', kind: 'original', shown: true }])
    expect(d.book).toMatchObject({ language: 'ja', description: '説明' })
    expect(d.fresh).toMatchObject({ title: ['キッチン'], author: ['吉本ばなな'], fields: ['language', 'description'] })
    expect(d.fresh!.ebooks).toHaveLength(1)
    expect(d.offers).toEqual({})
  })
  it('replaces nothing in a book that has its own values', () => {
    const d = unpack(draftOf({ ...newBook(), title: 'Kitchen', language: 'en', description: 'Mine' }), arrived())
    expect(d.titles.map((r) => [r.text, r.kind, r.shown])).toEqual([['Kitchen', 'original', true], ['キッチン', '', false]])
    expect(d.book).toMatchObject({ language: 'en', description: 'Mine' })
    expect(d.offers).toEqual({ language: 'ja', description: '説明' })
  })
  it('adds nothing twice', () => {
    const once = unpack(draftOf(newBook()), arrived())
    expect(isEmpty(unpack({ ...once, fresh: NOTHING, offers: {} }, arrived()))).toBe(true)
  })
  it('suggests by product, then by title', () => {
    const other = { ...newBook(), title: 'キッチン' }
    const same = { ...newBook(), title: 'Kitchen', ebooks: arrived().ebooks }
    expect(suggest(arrived(), [other, same])).toBe(same)
    expect(suggest(arrived(), [other])).toBe(other)
    expect(suggest(arrived(), [newBook()])).toBeUndefined()
  })
  it('leaves out what was removed', () => {
    expect(without(arrived(), 'ebook').ebooks).toEqual([])
    expect(without(arrived(), 'description')).not.toHaveProperty('description')
  })
  it('is finished only with nothing missing', () => {
    const book = { ...newBook(), title: 'Kitchen', author: 'A', description: 'd', cover: 'https://example.com/c.jpg', vias: [{ id: '1', type: 'personal' as const, note: 'n' }] }
    expect(finished(book)).toBe(false)
    expect(finished({ ...book, noEbook: true })).toBe(true)
  })
})
