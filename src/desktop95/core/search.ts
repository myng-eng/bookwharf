// Finding books by name, shared by Find and by a package's "Deliver to Another Book".
import { type Book, fold } from './model'

/** Books with every word of the query in some title or author, a ship's included. No words finds all. */
export function findBooks(books: Book[], query: string): Book[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return books.filter((b) => {
    const hay = fold([b, ...b.ebooks].flatMap((n) => [n.title, ...n.altTitles, n.author, ...n.altAuthors]).join(' '))
    return words.every((w) => hay.includes(w))
  })
}
