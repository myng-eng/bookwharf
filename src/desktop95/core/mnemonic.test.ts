import { describe, expect, it } from 'vitest'
import { letterOf, pick } from './mnemonic'

describe('menu letters', () => {
  it('reads the underlined letter', () => {
    expect([letterOf('Run...'), letterOf('Shut Down...', 2)]).toEqual(['r', 'u'])
  })
  it('chooses the only row, and steps through several', () => {
    const letters = ['n', 'c', '', 'c']
    expect(pick(letters, 0, 'N')).toEqual({ at: 0, choose: true })
    expect(pick(letters, 0, 'c')).toEqual({ at: 1, choose: false })
    expect(pick(letters, 1, 'c')).toEqual({ at: 3, choose: false })
    expect(pick(letters, 3, 'c')).toEqual({ at: 1, choose: false })
    expect(pick(letters, 0, 'x')).toBeNull()
  })
})
