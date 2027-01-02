import { expect, it } from 'vitest'
import { SCHEMES, schemeOf } from './scheme'

it('keeps a known scheme and falls back to the standard one', () => {
  for (const [id] of SCHEMES) expect(schemeOf(id)).toBe(id)
  expect(schemeOf('gone')).toBe('standard')
  expect(schemeOf(null)).toBe('standard')
})
