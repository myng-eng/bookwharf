// The programs that open a .bk or an .awd file: read it first, edit it from there.
import { useEffect, useState } from 'react'
import { removeAward, removeBook, untouched } from '../actions'
import { offerClose } from '../closetab'
import { parseDraft } from '../data'
import { useConfirm } from '../layout'
import { type Award, type Book, type ViewMode, newAward, newBook, shownTitle, tidyNames } from '../model'
import { readPref, writePref } from '../prefs'
import { Frame } from '../shell/Frame'
import { store, useStore } from '../store'
import { type Win, closeWindow, editing } from '../wm'
import { AwardForm } from './Awards'
import { BookForm } from './BookForm'
import { AwardInfo, BookInfo } from './Info'

function useEditing(key: string) {
  const [edit, setEdit] = useState(false)
  useEffect(() => {
    if (editing.delete(key)) setEdit(true)
  })
  return [edit, setEdit] as const
}

const DRAFTS = { books: 'draft', awards: 'awardDraft' }

/** What both programs do with their file; only the form and the reading view differ. */
function useRecord<T extends Book | Award>(kind: 'books' | 'awards', win: Win, records: T[], blank: () => T) {
  const isNew = win.arg === 'new'
  // A new file stays a local draft until Save puts it in the catalog.
  const [draft, setDraft] = useState<T>(() => (isNew && (parseDraft(kind, readPref(DRAFTS[kind], null)) as T | null)) || blank())
  const record = isNew ? draft : records.find((r) => r.id === win.arg)
  const [edit, setEdit] = useEditing(win.key)
  const [ask, dialog] = useConfirm()
  const change = (next: T) => {
    if (!isNew) return store.put(kind, next as never)
    setDraft(next)
    writePref(DRAFTS[kind], next)
  }
  const tidy = () => {
    if (record && !isNew && record.title.trim() && JSON.stringify(tidyNames(record)) !== JSON.stringify(record)) store.put(kind, tidyNames(record) as never)
  }
  const discard = () => {
    writePref(DRAFTS[kind], null)
    closeWindow(win.key)
    if (kind === 'books') offerClose()
  }
  const cancel = async () => {
    if (!record || untouched(kind, record) || (await ask(`Discard what you entered for this ${kind === 'books' ? 'book' : 'award'}?`, 'Discard'))) discard()
  }
  const done = () => {
    if (!record) return
    if (!isNew) {
      tidy()
      return setEdit(false)
    }
    store.put(kind, tidyNames(record) as never)
    writePref(DRAFTS[kind], null)
    closeWindow(win.key)
    if (kind === 'books') offerClose(record.title.trim())
  }
  const close = () => {
    if (isNew) return void cancel()
    if (edit) tidy()
    closeWindow(win.key)
  }
  return { isNew, record, edit, setEdit, ask, dialog, change, cancel, done, close }
}

function Missing({ what }: { what: string }) {
  const { status } = useStore()
  return (
    <div className="empty">
      <h2>{what} not found</h2>
      <p>{status.state === 'saving' ? 'Still fetching from GitHub.' : 'It may have been deleted on another device.'}</p>
    </div>
  )
}

interface Props { win: Win; active: boolean; mode: ViewMode }

export function BookApp({ win, active, mode }: Props) {
  const { data } = useStore()
  const r = useRecord<Book>('books', win, data.books.records, newBook)
  const book = r.record
  const name = r.isNew ? 'New book' : book ? `${shownTitle(book, mode).text || 'Untitled'}.bk` : 'Not found'
  return (
    <Frame win={win} active={active} icon="ri-bk" title={`${name} - BookPad`} onClose={r.close}>
      {book && !r.isNew && !r.edit && (
        <div className="toolbar">
          <button type="button" className="button" onClick={() => r.setEdit(true)}>Edit book</button>
          <button type="button" className="button" onClick={async () => { if (await removeBook(book, r.ask)) closeWindow(win.key) }}>Delete</button>
        </div>
      )}
      <div className="doc">
        {!book ? <Missing what="Book" />
          : r.isNew || r.edit
            ? <BookForm book={book} isNew={r.isNew} ask={r.ask} onChange={r.change} onDone={r.done} onCancel={() => void r.cancel()}
              onDelete={async () => { if (await removeBook(book, r.ask)) closeWindow(win.key) }} />
            : <div className="info"><BookInfo book={book} awards={data.awards.records} mode={mode} /></div>}
      </div>
      {r.dialog}
    </Frame>
  )
}

export function AwardApp({ win, active, mode }: Props) {
  const { data } = useStore()
  const r = useRecord<Award>('awards', win, data.awards.records, newAward)
  const award = r.record
  const name = r.isNew ? 'New award' : award ? `${shownTitle(award, mode).text || 'Untitled award'}.awd` : 'Not found'
  const remove = async () => { if (award && (await removeAward(award, r.ask))) closeWindow(win.key) }
  return (
    <Frame win={win} active={active} icon="ri-awd" title={`${name} - Laurels`} onClose={r.close}>
      {award && !r.isNew && !r.edit && (
        <div className="toolbar">
          <button type="button" className="button" onClick={() => r.setEdit(true)}>Edit award</button>
          <button type="button" className="button" onClick={() => void remove()}>Delete</button>
        </div>
      )}
      <div className="doc">
        {!award ? <Missing what="Award" />
          : r.isNew || r.edit
            ? <AwardForm award={award} isNew={r.isNew} onChange={r.change} onDone={r.done} onCancel={() => void r.cancel()} onDelete={() => void remove()} />
            : <div className="info"><AwardInfo award={award} books={data.books.records} mode={mode} /></div>}
      </div>
      {r.dialog}
    </Frame>
  )
}
