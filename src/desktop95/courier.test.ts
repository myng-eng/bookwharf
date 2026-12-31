import { describe, expect, it } from 'vitest'
import { arrival } from './courier'

const address = (found: object) => `#/import/${encodeURIComponent(JSON.stringify(found))}`
const page = {
  title: 'サンプル書名', authors: ['著者'], format: 'Kindle', language: '日本語', store: 'www.amazon.co.jp',
  url: 'https://www.amazon.co.jp/dp/B000000000', description: '説明',
}

describe('Carrier Gull', () => {
  it('reads an arrival and ignores other addresses', () => {
    expect(arrival('#/books')).toBeNull()
    expect(arrival('#/import/nonsense')).toEqual({ source: 'amazon', book: null })
    expect(arrival(address(page))?.book).toMatchObject({ title: 'サンプル書名', author: '著者', language: 'ja', description: '説明' })
  })
})
