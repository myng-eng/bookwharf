import { expect, it } from 'vitest'
import { parse, serialize } from './data'
import { type Book, newBook } from './model'
import { rowsOf, shownName, withRows } from './names'

const book = (title: string, altTitles: string[]): Book => ({ ...newBook(), title, altTitles })

it('labels what it can tell and leaves the rest unlabelled', () => {
  expect(rowsOf(book('射雕英雄传', ['Anh hùng xạ điêu', 'Condor Heroes']), 'title').map((r) => r.kind)).toEqual(['original', 'vi', ''])
  expect(rowsOf(book('Snow Country', ['雪国']), 'title').map((r) => r.kind)).toEqual(['', 'original'])
})
it('shows the first name until another is picked, and keeps the pick through a save', () => {
  const read = book('射雕英雄传', ['Anh hùng xạ điêu'])
  expect(shownName(read, 'title')).toBe('射雕英雄传')
  const picked = withRows(read, 'title', rowsOf(read, 'title').map((r, i) => ({ ...r, shown: i === 1 })))
  expect(picked).toMatchObject({ title: '射雕英雄传', shownTitle: 'Anh hùng xạ điêu' })
  expect(shownName(picked, 'title')).toBe('Anh hùng xạ điêu')
  expect(parse('books', serialize('books', { records: [picked], deleted: {} })).records[0]).toEqual(picked)
})
it('leads with the original and drops blank and repeated rows', () => {
  const next = withRows(book('a', []), 'title', [
    { text: 'B', kind: 'en', shown: true }, { text: ' ', kind: '', shown: false },
    { text: 'C', kind: 'original', shown: false }, { text: 'B', kind: '', shown: false },
  ])
  expect(next).toMatchObject({ title: 'C', altTitles: ['B'], shownTitle: 'B', titleKinds: { B: 'en', C: 'original' } })
})
