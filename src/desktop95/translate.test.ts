import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadModel, modelFor } from './translate'

type Pair = { sourceLanguage: string; targetLanguage: string }
const name = (p: Pair) => `${p.sourceLanguage}>${p.targetLanguage}`
function translator(have: string[]) {
  const created: string[] = []
  vi.stubGlobal('Translator', {
    availability: async (p: Pair) => (have.includes(name(p)) ? 'available' : 'downloadable'),
    create: async (p: Pair) => void created.push(name(p)),
  })
  return created
}
afterEach(() => vi.unstubAllGlobals())

describe('adopting', () => {
  it('downloads both directions for Vietnamese, and one for any other', async () => {
    const created = translator([])
    const vietnamese = downloadModel('vi', () => {})
    // Both have been asked for before anything is waited on, so the click still counts.
    expect(created).toEqual(['vi>en', 'en>vi'])
    await vietnamese
    await downloadModel('ru', () => {})
    expect(created.slice(2)).toEqual(['ru>en'])
  })
  it('is not done for Vietnamese until both are there', async () => {
    translator(['vi>en'])
    expect(await modelFor('vi')).toBe('downloadable')
    translator(['vi>en', 'en>vi'])
    expect(await modelFor('vi')).toBe('available')
  })
})
