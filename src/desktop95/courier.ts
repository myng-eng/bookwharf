// Carrier Gull's rules, apart from its windows: what arrives from a page.
import { readFound, toBook } from './amazon'
import type { Book } from './model'

/** The websites it can read. Each has its own bookmark, so adding one leaves the others alone. */
export const SOURCES = [{ id: 'amazon', name: 'Amazon', brings: 'Books', pages: 'Book pages' }] as const
export type SourceId = (typeof SOURCES)[number]['id']

const ARRIVAL = '#/import/'
/** Null for an address that is not an arrival. `book` is null when nothing could be read from it. */
export function arrival(hash: string): { source: SourceId; book: Book | null } | null {
  if (!hash.startsWith(ARRIVAL)) return null
  const found = readFound(hash.slice(ARRIVAL.length))
  return { source: 'amazon', book: found && toBook(found) }
}
