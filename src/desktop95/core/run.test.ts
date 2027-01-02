import { describe, expect, it } from 'vitest'
import { newBook } from './model'
import { runTarget } from './run'

const named = [{ name: 'Chart Room', id: 'bindery' }, { name: 'Books', id: 'folder:books' }]
const snow = { ...newBook(), title: 'Snow Country' }
const books = [snow, { ...newBook(), title: 'Mắt Biếc' }, { ...newBook(), title: 'Biếc' }, { ...newBook(), title: 'Books' }]

describe('Run', () => {
  it('opens a program or folder by its name, before any book', () => {
    expect(runTarget('the chart  room', named, books)).toEqual({ kind: 'named', id: 'bindery' })
    expect(runTarget(' BOOKS ', named, books)).toEqual({ kind: 'named', id: 'folder:books' })
  })
  it('opens the one book that matches, as typed or as its file is named', () => {
    expect(runTarget('snow', named, books)).toEqual({ kind: 'book', id: snow.id })
    expect(runTarget('Snow Country.tre', named, books)).toEqual({ kind: 'book', id: snow.id })
  })
  it('hands several to Find and says when there is none', () => {
    expect(runTarget('biec', named, books)).toEqual({ kind: 'find', query: 'biec' })
    expect(runTarget('nothing', named, books)).toEqual({ kind: 'missing' })
    expect(runTarget('.tre', named, books)).toEqual({ kind: 'missing' })
  })
})
