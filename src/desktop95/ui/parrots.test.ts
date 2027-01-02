import { describe, expect, it } from 'vitest'
import { LANGUAGES, languageFlag } from '../core/model'
import { PARROTS, SIZE, colourOf, pixels } from './parrots'

const all = Object.values(PARROTS)

describe('parrots', () => {
  it('has one with a flag for every language but English', () => {
    const codes = Object.keys(LANGUAGES).filter((c) => c !== 'en' && c !== 'other')
    expect(Object.keys(PARROTS).sort()).toEqual(codes.sort())
    expect(codes.every(languageFlag)).toBe(true)
  })
  it('differs in name and in shape from every other', () => {
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length)
    expect(new Set(all.map((p) => `${p.tail} ${p.crest} ${p.beak}`)).size).toBe(all.length)
  })
  it('keeps every shape inside the canvas, outline and all', () => {
    for (const tail of ['short', 'long', 'fork', 'fan'] as const) {
      for (const crest of ['none', 'tuft', 'mohawk', 'curl'] as const) {
        for (const beak of ['hook', 'big', 'tiny'] as const) {
          const cut = pixels({ tail, crest, beak }).flatMap((row, y) => row.filter((s, x) => s && s !== 'line' && (!x || !y || x === SIZE - 1 || y === SIZE - 1)))
          expect(cut, `${tail} ${crest} ${beak}`).toEqual([])
        }
      }
    }
  })
  it('has a colour for every pixel', () => {
    for (const p of all) expect(pixels(p).flat().every((s) => !s || /^#[0-9a-f]{3,6}$/.test(colourOf(p, s)))).toBe(true)
  })
})
