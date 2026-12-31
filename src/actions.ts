// Things a program does to a file from more than one place.
import { counted } from './fields'
import { type Award, type Book, newAward, newBook } from './model'
import { store } from './store'

type Ask = (text: string, action: string) => Promise<boolean>

const content = (record: object) => JSON.stringify({ ...record, id: '', createdAt: '', updatedAt: '' })
/** Nothing has been entered, so discarding needs no question. */
export const untouched = (kind: 'books' | 'awards', record: object) =>
  content(record) === content(kind === 'books' ? newBook() : newAward())

export async function removeBook(book: Book, ask: Ask) {
  if (!(await ask(`Delete "${book.title || 'Untitled'}" from your catalog? This also removes it on your other devices.`, 'Delete book'))) return false
  store.remove('books', book.id)
  return true
}

export async function removeAward(award: Award, ask: Ask) {
  const users = store.getSnapshot().data.books.records.filter((b) => b.vias.some((v) => v.type === 'award' && v.awardId === award.id))
  const entries = users.length
    ? ` ${counted(users.length, 'book')} will lose the "Found via" entry for it, with its year, sub prize and result. The ${users.length === 1 ? 'book itself stays' : 'books themselves stay'}.`
    : ''
  if (!(await ask(`Delete "${award.title || 'Untitled award'}"?${entries} This also removes it on your other devices.`, 'Delete award'))) return false
  for (const book of users) store.put('books', { ...book, vias: book.vias.filter((v) => v.type !== 'award' || v.awardId !== award.id) })
  store.remove('awards', award.id)
  return true
}
