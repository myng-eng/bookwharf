import { expect, it } from 'vitest'
import { defaultPicks, merge } from './amazon'
import { addBlank, chosen, choosing, edit, moveFirst, setMain, toggleAlt } from './choosing'
import { parse, serialize } from './data'
import { newBook } from './model'

const base = () => choosing([
  { label: 'Yours', value: '雪国', column: 0, role: 'main' },
  { label: 'Yours (alt)', value: 'Yukiguni', column: 0, role: 'alt' },
  { label: 'Amazon', value: '雪国', column: 1, role: 'alt' },
  { label: 'Amazon · English', value: 'Snow Country', column: 1, role: 'alt' },
  { label: 'Amazon', value: '', column: 1, role: 'alt' },
])

it('shares one box between matching values and drops empty ones', () => {
  const c = base()
  expect(c.items.map((i) => i.label)).toEqual(['Yours and Amazon', 'Yours (alt)', 'Amazon · English'])
  expect(chosen(c)).toEqual({ main: '雪国', alts: ['Yukiguni', 'Snow Country'] })
})

it('keeps the old main as an alternative', () => {
  expect(chosen(setMain(base(), 2))).toEqual({ main: 'Snow Country', alts: ['Yukiguni', '雪国'] })
})

it('ticks, reorders, edits and adds', () => {
  expect(chosen(toggleAlt(base(), 1)).alts).toEqual(['Snow Country'])
  expect(chosen(moveFirst(base(), 2)).alts).toEqual(['Snow Country', 'Yukiguni'])
  expect(chosen(edit(addBlank(base()), 3, 'Neige')).alts).toContain('Neige')
})

it('keeps one alternative for long text', () => {
  expect(chosen(toggleAlt(toggleAlt(base(), 1), 1, true)).alts).toEqual(['Yukiguni'])
  expect(chosen(setMain(base(), 2, true))).toEqual({ main: 'Snow Country', alts: ['雪国'] })
})

it('saves the alternative description and carries it into a catalog book', () => {
  const from = { ...newBook(), description: '原文', altDescription: 'English' }
  const books = { records: [from], deleted: {} }
  expect(parse('books', serialize('books', books)).records[0].altDescription).toBe('English')
  const empty = newBook()
  expect(merge(empty, from, defaultPicks(empty, from)).altDescription).toBe('English')
  const own = { ...newBook(), description: 'mine' }
  expect(merge(own, from, defaultPicks(own, from)).altDescription).toBeUndefined()
})
