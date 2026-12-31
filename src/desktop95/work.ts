// What a book still lacks. The Chart Room's "Work left" list and its Home chart read the same answers.
import { type Book, availability, coverUrl, isLatin } from './model'
import { shownName } from './names'

/** Each check has the part of the worksheet that fills it. */
export function work(book: Book): { label: string; short: string; done: boolean; section: number; next: string }[] {
  const title = shownName(book, 'title')
  return [
    { label: 'Intel', short: 'Intel', done: book.vias.length > 0, section: 0, next: 'Say where you found it.' },
    { label: 'Title and author', short: 'Title, author', done: !!book.title && !!book.author, section: 1, next: 'Add the title and author.' },
    { label: 'A title you can read', short: 'Readable title', done: !!title && isLatin(title), section: 1, next: 'Add a Vietnamese, English or romanized title.' },
    { label: 'Description', short: 'Description', done: !!(book.description || book.altDescription), section: 1, next: 'Add a description.' },
    { label: 'Ship checked', short: 'Ship checked', done: availability(book) !== 'uncharted', section: 2, next: 'Check whether there is a ship.' },
    { label: 'Cover', short: 'Cover', done: !!coverUrl(book), section: 1, next: 'Add a cover link.' },
  ]
}

/** Nothing missing, which includes the ebook having been checked. */
export const finished = (book: Book) => work(book).every((w) => w.done)
