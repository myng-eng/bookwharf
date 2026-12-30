import { useState } from 'react'
import { parseDraft } from '../data'
import { Area, Language, counted } from '../fields'
import { FormHead, Section, useConfirm } from '../layout'
import { type Via, bulkBooks, newBook, newVia, repeatedTitles } from '../model'
import { closeWindow } from '../nav'
import { readPref, writePref } from '../prefs'
import { store, useStore } from '../store'
import { Window } from '../window'
import { FoundVia } from './BookForm'

const DRAFT = 'bulkDraft'
// A batch is often a shortlist, so no result is assumed.
const newBulkVia = (type: Via['type']): Via => {
  const via = newVia(type)
  return via.type === 'award' ? { ...via, result: '' } : via
}
/** What was typed last time. The language and vias are kept in the shape of a book, to reuse its check. */
const readDraft = () => {
  const saved = readPref<{ titles?: unknown; book?: unknown } | null>(DRAFT, null)
  return {
    titles: typeof saved?.titles === 'string' ? saved.titles : '',
    book: parseDraft('books', saved?.book) ?? newBook(),
  }
}

export function BulkForm() {
  const { data } = useStore()
  const [draft, setDraft] = useState(readDraft)
  const [done, setDone] = useState(false)
  const [ask, dialog] = useConfirm()
  if (done) return null

  const { titles, book } = draft
  const set = (part: Partial<typeof draft>) => {
    const next = { ...draft, ...part }
    setDraft(next)
    writePref(DRAFT, next)
  }
  const books = bulkBooks(titles, book.language, book.vias)
  const repeated = repeatedTitles(titles, data.books.records)
  const finish = () => {
    setDone(true)
    writePref(DRAFT, null)
    closeWindow()
  }
  const save = () => {
    if (!books.length) return
    store.putAll('books', books)
    finish()
  }
  const cancel = async () => {
    const untouched = !titles.trim() && !book.language && !book.vias.length
    if (untouched || (await ask('Discard what you entered for these books?', 'Discard'))) finish()
  }

  return (
    <Window kind="Books" label="Bulk add books" onClose={closeWindow}>
      <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); save() }}>
        <FormHead title="Bulk add books" submit={books.length ? `Add ${counted(books.length, 'book')}` : 'Add books'} done={books.length > 0}
          other={<button type="button" className="button" onClick={() => void cancel()}>Cancel</button>}>
          {!books.length && 'Enter at least one title.'}
        </FormHead>

        <FoundVia note="Applied to every book." vias={book.vias} awards={data.awards.records} create={newBulkVia} focusFirst
          onChange={(vias) => set({ book: { ...book, vias } })} />

        <Section name="Books" note="Authors and ebooks can be filled in later.">
          <div className="pair"><Language value={book.language} onChange={(language) => set({ book: { ...book, language } })} /></div>
          <Area label="Titles, one per line" rows={10} value={titles} onChange={(t) => set({ titles: t })} />
          {repeated.length > 0 && (
            <p className="problem" role="status">
              Already in your catalog or listed twice, and will still be added: {repeated.join('; ')}
            </p>
          )}
        </Section>

        {dialog}
      </form>
    </Window>
  )
}
