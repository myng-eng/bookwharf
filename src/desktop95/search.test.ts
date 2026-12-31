import { describe, expect, it } from 'vitest'
import { newBook, newEbook } from './model'
import { findBooks } from './search'

const book = { ...newBook(), title: 'Mắt Biếc', author: 'Nguyễn Nhật Ánh' }
const shipped = { ...newBook(), title: '雪国', ebooks: [{ ...newEbook(newBook()), title: 'Snow Country' }] }
const all = [book, shipped]

describe('findBooks', () => {
  it('matches words across title and author, without accents', () => {
    expect(findBooks(all, 'biec nguyen')).toEqual([book])
  })
  it("matches a ship's title", () => {
    expect(findBooks(all, 'snow')).toEqual([shipped])
  })
  it('finds all with no words', () => {
    expect(findBooks(all, '  ')).toEqual(all)
  })
})
