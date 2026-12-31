import { describe, expect, it, vi } from 'vitest'
import { visibleTabs } from './deck'

// The bench reads the browser's storage as it loads.
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
const { DECK_LIMIT, closeBooks, getBench, openAll, openOnBench } = await import('./bench')

const ids = Array.from({ length: 12 }, (_, n) => `b${n}`)

describe('the deck', () => {
  it('shows the tabs that fit, the front one among them', () => {
    expect(visibleTabs(ids.slice(0, 6), 'b0', 700)).toEqual({ shown: ids.slice(0, 6), more: false })
    expect(visibleTabs(ids, 'b0', 700)).toEqual({ shown: ids.slice(0, 5), more: true })
    expect(visibleTabs(ids, 'b9', 700).shown).toEqual(['b0', 'b1', 'b2', 'b3', 'b9'])
  })
  it('opens several books at once, up to its limit', () => {
    const many = Array.from({ length: DECK_LIMIT + 3 }, (_, n) => `m${n}`)
    expect(openAll(many, 'm5')).toBe(3)
    expect(getBench().open).toHaveLength(DECK_LIMIT)
    expect(getBench().active).toBe('m5')
    expect(openOnBench('extra')).toBe(false)
    expect(openOnBench('m7')).toBe(true)
    closeBooks(many)
    expect(getBench().open).toEqual([])
  })
})
