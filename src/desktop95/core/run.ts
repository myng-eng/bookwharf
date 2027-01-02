// What the Run box opens for the words typed into it.
import { type Book, fold } from './model'
import { findBooks } from './search'

export type RunTarget =
  | { kind: 'named'; id: string }
  | { kind: 'book'; id: string }
  | { kind: 'find'; query: string }
  | { kind: 'missing' }

const key = (s: string) => fold(s).trim().replace(/\s+/g, ' ').replace(/^the /, '')

/** A program or folder by its whole name comes first, then books with these words. */
export function runTarget(text: string, named: { name: string; id: string }[], books: Book[]): RunTarget {
  const typed = text.trim()
  const hit = named.find((n) => key(n.name) === key(typed))
  if (hit) return { kind: 'named', id: hit.id }
  // A file is shown as "Title.tre", so that works too.
  const query = typed.replace(/\.tre$/i, '')
  const found = query ? findBooks(books, query) : []
  if (!found.length) return { kind: 'missing' }
  return found.length === 1 ? { kind: 'book', id: found[0].id } : { kind: 'find', query }
}
