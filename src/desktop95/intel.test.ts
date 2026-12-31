import { describe, expect, it } from 'vitest'
import { newBook, newVia, withIntel } from './model'

describe('withIntel', () => {
  it('adds to each book that lacks it, with its own id', () => {
    const via = { ...newVia('personal'), note: 'fair' }
    const has = { ...newBook(), vias: [{ ...via, id: 'other' }] }
    const lacks = [newBook(), newBook()]
    const changed = withIntel([has, ...lacks], via)
    expect(changed.map((b) => b.id)).toEqual(lacks.map((b) => b.id))
    expect(changed[0].vias).toMatchObject([{ note: 'fair' }])
    expect(changed[0].vias[0].id).not.toBe(changed[1].vias[0].id)
  })
})
