import { describe, expect, it } from 'vitest'
import { type Column, chartSorted } from './chart'

const row = (name: string, author: string, ...checks: boolean[]) => ({ name, author, checks: checks.map((done) => ({ done })) })
const rows = [row('b', 'x', true, true), row('c', 'w', false, false), row('a', 'y', true, false)]
const names = (by: Column, reverse = false) => chartSorted(rows, { by, reverse }).map((r) => r.name).join('')

describe('chartSorted', () => {
  it('sorts by name and author', () => {
    expect(names('name')).toBe('abc')
    expect(names('author')).toBe('cba')
  })
  it('puts what is missing first under a check, ties by name', () => {
    expect(names(1)).toBe('acb')
    expect(names(1, true)).toBe('bac')
  })
  it('puts the most finished first under progress', () => {
    expect(names('progress')).toBe('bac')
    expect(names('progress', true)).toBe('cab')
  })
})
