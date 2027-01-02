import { describe, expect, it } from 'vitest'
import { emptyData } from './data'
import { newAward, newBook } from './model'
import { backupText, planRestore, readBackup, restore } from './restore'
import { Store } from './sync'

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
}
const device = () => new Store(memory())
const book = (title: string) => ({ ...newBook(), title })
const titles = (s: Store) => s.getSnapshot().data.books.records.map((b) => b.title).sort()

describe('restoring a backup', () => {
  it('adds what is missing and leaves what is here as it is', () => {
    const old = device()
    const kept = book('Kept'), lost = book('Lost'), award = { ...newAward(), title: 'Prize' }
    old.putAll('books', [kept, lost])
    old.put('awards', award)
    const backup = readBackup(backupText(old.getSnapshot().data))

    const now = device()
    now.putAll('books', [{ ...kept, title: 'Kept, edited since' }, book('Newer')])
    const plan = restore(now, backup)
    expect([plan.books.length, plan.awards.length, plan.here, plan.deleted]).toEqual([1, 1, { books: 1, awards: 0 }, 0])
    expect(titles(now)).toEqual(['Kept, edited since', 'Lost', 'Newer'])
    expect(restore(now, backup)).toMatchObject({ books: [], awards: [] })
  })
  it('brings back a deleted book, dated after its deletion', () => {
    const s = device()
    const one = book('Sunk')
    s.put('books', one)
    const backup = readBackup(backupText(s.getSnapshot().data))
    s.remove('books', one.id)
    expect(restore(s, backup).deleted).toBe(1)
    const { records, deleted, bin } = s.getSnapshot().data.books
    expect(records[0].updatedAt > deleted[one.id]).toBe(true)
    expect(bin).toEqual({})
  })
  it("prefers the Locker's copy when it is newer than the file's", () => {
    const s = device()
    const one = book('First title')
    s.put('books', one)
    const backup = readBackup(backupText(s.getSnapshot().data))
    s.put('books', { ...one, title: 'Edited after the backup' })
    s.remove('books', one.id)
    restore(s, backup)
    expect(titles(s)).toEqual(['Edited after the backup'])
  })
  it('refuses a file that is not a backup, whole', () => {
    const good = JSON.parse(backupText({ ...emptyData(), books: { records: [book('Fine')], deleted: {} } }))
    const bad = [
      'not json', 'null', '{}', '[]',
      JSON.stringify({ books: good.books }),
      JSON.stringify({ ...good, awards: { version: 2, awards: [] } }),
      // One broken record spoils the file.
      JSON.stringify({ ...good, books: { ...good.books, books: [...good.books.books, { id: 'x' }] } }),
    ]
    for (const text of bad) expect(() => readBackup(text)).toThrow()
  })
  it('counts a book listed twice once', () => {
    const one = book('Twice')
    const backup = readBackup(backupText({ ...emptyData(), books: { records: [one, one], deleted: {} } }))
    expect(planRestore(emptyData(), backup).books).toHaveLength(1)
  })
})
