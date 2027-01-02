// The backup file, and putting back from it what is missing. It only ever adds.
import { type Data, type Kind, merge, parse, serialize } from './data'
import type { Award, Book } from './model'
import type { Store } from './sync'

export interface Backup { books: Book[]; awards: Award[] }

/** What Save Backup writes. */
export const backupText = (data: Data) => JSON.stringify({
  books: JSON.parse(serialize('books', data.books)), awards: JSON.parse(serialize('awards', data.awards)),
}, null, 2)

/** Throws unless the whole file reads as a backup. */
export function readBackup(text: string): Backup {
  let file: Partial<Record<Kind, unknown>> | null
  try {
    file = JSON.parse(text)
  } catch {
    throw new Error('It is not a JSON file.')
  }
  const read = <K extends Kind>(kind: K) => {
    if (!file || typeof file[kind] !== 'object' || !file[kind]) throw new Error(`It has no ${kind}.`)
    const { records } = parse(kind, JSON.stringify(file[kind]), kind)
    // Should the file hold an id twice, the newer one counts.
    return merge<Book | Award>({ records, deleted: {} }, { records: [], deleted: {} }).records
  }
  return { books: read('books') as Book[], awards: read('awards') as Award[] }
}

/**
 * The records whose id is not here now. For one deleted earlier, the copy in Davy Jones' Locker is taken
 * instead when it is newer than the file's, so that bringing it back loses no edit.
 */
export function planRestore(data: Data, backup: Backup) {
  let here = { books: 0, awards: 0 }, deleted = 0
  const add = <T extends Book | Award>(kind: Kind, records: T[]): T[] => {
    const have = new Set(data[kind].records.map((r) => r.id))
    const bin = (data[kind].bin ?? {}) as Record<string, T>
    const missing = records.filter((r) => !have.has(r.id))
    here = { ...here, [kind]: records.length - missing.length }
    return missing.map((r) => {
      if (data[kind].deleted[r.id]) deleted++
      return bin[r.id]?.updatedAt > r.updatedAt ? bin[r.id] : r
    })
  }
  const books = add('books', backup.books), awards = add('awards', backup.awards)
  return { books, awards, here, deleted }
}

/**
 * Adds what is missing as the catalog stands now, through the store's usual save. The store dates each
 * record after its deletion, so the next sync keeps it.
 */
export function restore(store: Store, backup: Backup) {
  // Another tab may have added some since.
  store.adoptStored()
  const plan = planRestore(store.getSnapshot().data, backup)
  // Awards first, as books point at them.
  if (plan.awards.length) store.putAll('awards', plan.awards)
  if (plan.books.length) store.putAll('books', plan.books)
  return plan
}
