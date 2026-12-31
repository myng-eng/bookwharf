// Original and English side by side for a book being added, each with a choice of which is the main one.
import { useRef, useState } from 'react'
import { type Choosing, choosing, chosen } from './choosing'
import type { Book } from './model'
import { useTranslate } from './views/Translate'

export type Translated = Record<'title' | 'author' | 'description', Choosing>

export function useTranslatedNames(book: Book | undefined, set: (part: Partial<Book>) => void, wanted: boolean) {
  const [translated, setTranslated] = useState<Translated | null>(null)
  const fill = useRef<(english: string[]) => void>(() => {})
  const translation = useTranslate(
    book?.language ?? '', [book?.title ?? '', book?.author ?? '', book?.description ?? ''], (english) => fill.current(english),
    wanted && !translated,
    // Not by itself for a draft that already holds other versions.
    !book?.altDescription && !book?.altTitles.length,
  )
  const apply = (next: Translated) => {
    setTranslated(next)
    const title = chosen(next.title), author = chosen(next.author), description = chosen(next.description)
    set({
      title: title.main, altTitles: title.alts, author: author.main, altAuthors: author.alts,
      description: description.main || undefined, altDescription: description.alts[0] || undefined,
    })
  }
  fill.current = ([title, author, description]) => {
    if (!book) return
    const pair = (value: string | undefined, english: string, alts: string[] = []) => choosing([
      { label: 'Amazon', value, column: 0, role: 'main' },
      ...alts.map((a) => ({ label: 'Added', value: a, column: 0 as const, role: 'alt' as const })),
      { label: 'Amazon · English', value: english, column: 1, role: 'alt' },
    ])
    apply({
      title: pair(book.title, title, book.altTitles),
      author: pair(book.author, author, book.altAuthors),
      description: pair(book.description, description),
    })
  }
  return { translated, translation, apply }
}
