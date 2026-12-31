import { describe, expect, it } from 'vitest'
import { NOWHERE, arrival, finished, viasOf, withEnglish } from './courier'
import { parse, serialize } from './data'

const address = (found: object) => `#/import/${encodeURIComponent(JSON.stringify(found))}`
const page = {
  title: 'サンプル書名', authors: ['著者'], format: 'Kindle', language: '日本語', store: 'www.amazon.co.jp',
  url: 'https://www.amazon.co.jp/dp/B000000000', description: '説明',
}

describe('Web Courier', () => {
  it('reads an arrival and ignores other addresses', () => {
    expect(arrival('#/books')).toBeNull()
    expect(arrival('#/import/nonsense')).toEqual({ source: 'amazon', book: null })
    expect(arrival(address(page))?.book).toMatchObject({ title: 'サンプル書名', author: '著者', language: 'ja', description: '説明' })
  })
  it('keeps the original as the main name, with the English beside it', () => {
    const book = withEnglish(arrival(address(page))!.book!, ['Sample title', 'Author', 'A description'])
    expect(book).toMatchObject({ title: 'サンプル書名', altTitles: ['Sample title'], altAuthors: ['Author'], altDescription: 'A description' })
  })
  it('records where it was found only when something was filled in', () => {
    expect(viasOf(NOWHERE)).toEqual([])
    expect(viasOf({ ...NOWHERE, kind: 'award' })).toEqual([])
    expect(viasOf({ ...NOWHERE, kind: 'social', source: ' A friend ' })).toMatchObject([{ type: 'social', source: 'A friend' }])
  })
  it('saves a record the catalog can read back', () => {
    const read = arrival(address(page))!.book!
    const book = finished({ ...read, title: 'Edited', altTitles: ['Edited'], altAuthors: [''], altDescription: ' ' }, { ...NOWHERE, note: 'note' })
    expect(book.altTitles).toEqual([])
    expect(book.altAuthors).toEqual([])
    expect(book).not.toHaveProperty('altDescription')
    expect(book.ebooks[0]).toMatchObject({ title: 'Edited', link: page.url })
    expect(parse('books', serialize('books', { records: [book], deleted: {} })).records[0]).toEqual(book)
  })
})
